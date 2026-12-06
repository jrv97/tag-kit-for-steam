import { animationFrame, type Delay, detach, isClipped, timeout } from "../dom";
import { dateFormat } from "../i18n/intl";
import type { BareMessageKey } from "../i18n/t";
import { KIND_BY_ID } from "../kinds/registry";
import type { AnyDisclosed } from "../kinds/verdicts";
import { sameList } from "../lists";
import type { MessageCatalog } from "../ports";
import { createElement } from "./element";
import { KIND_ATTRIBUTE } from "./kind-attributes";
import { fromValve, fullGameLine, type KindDetail, kindDetails, sourceLine } from "./kind-details";
import { fillNotes } from "./notes";

/** The card's id, the target of `aria-describedby` while focus holds it open. */
export const HOVER_CARD_ID = "tks-hovercard";

/** Set to `open` on the root element while the card shows; page CSS hides the store's hover. */
const OPEN_MARK = "data-tks-hovercard";

/** Elements that can open the card. */
const TRIGGER_SELECTOR = ".tks-badge, .tks-compact";

/** A pointer at rest this long opens the card; a sweep across a grid opens nothing. */
const OPEN_DELAY = 150;
/** Grace after the pointer leaves, so it can cross the offset onto the card. */
const CLOSE_DELAY = 100;

const MS_PER_SECOND = 1000;

const DESCRIBED_BY = "aria-describedby";
const ESCAPE = "Escape";

/** The token that sets the gap between trigger and card, and the card's viewport margin. */
const OFFSET_TOKEN = "--tks-hovercard-offset";

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Which trigger edge the card lines up with: compact badges hang it back over the capsule. */
export type Align = "start" | "end";

export interface CardPosition {
  readonly left: number;
  readonly top: number;
  readonly side: "below" | "above";
}

/**
 * Where the card goes: `offset` below the trigger, or above it when it would cross the bottom
 * edge and fits there, and at least `offset` inside the left and right edges.
 */
export function placeCard(
  trigger: Box,
  card: Size,
  viewport: Size,
  offset: number,
  align: Align,
): CardPosition {
  const below = trigger.bottom + offset;
  const above = trigger.top - offset - card.height;
  const side = below + card.height + offset <= viewport.height || above < offset
    ? "below"
    : "above";
  const preferred = align === "start" ? trigger.left : trigger.right - card.width;
  const left = Math.max(offset, Math.min(preferred, viewport.width - offset - card.width));
  return { left, top: side === "below" ? below : above, side };
}

/** Elements register here as they render; the card looks them up when an event reaches them. */
export interface CardTriggers {
  /**
   * Makes the element open the card with these disclosed verdicts, one entry each, in the order
   * given. Sets nothing on it. `ownPage` marks a trigger on the game's own store page, where the
   * card does not point to that page.
   */
  bind(trigger: Element, entries: readonly AnyDisclosed[], ownPage?: boolean): void;
}

export interface HoverCard extends CardTriggers {
  /** Removes the listeners and the card. */
  stop(): void;
}

export interface HoverCardOptions {
  /** Runs a callback after a delay and returns its cancel; `setTimeout` by default. */
  readonly delay?: Delay;
  /** Whether the clamped notes hide text; compares scroll and client height by default. */
  readonly overflows?: (notes: HTMLElement) => boolean;
  /** Schedules the follow after a scroll; `requestAnimationFrame` by default. */
  readonly frame?: (callback: () => void) => void;
}

type Via = "pointer" | "focus";

interface Open {
  readonly trigger: Element;
  readonly via: Via;
}

interface Card {
  readonly root: HTMLElement;
  readonly more: HTMLElement;
}

/** What a follow reuses from the last placement, so it reads only the trigger's box. */
interface Placed {
  readonly size: Size;
  readonly offset: number;
  readonly align: Align;
}

interface Binding {
  readonly entries: readonly AnyDisclosed[];
  readonly ownPage: boolean;
}

interface Described {
  readonly element: Element;
  readonly previous: string | null;
}

function asElement(target: EventTarget | null): Element | undefined {
  return target instanceof Element ? target : undefined;
}

/**
 * Shows the card in the browser's top layer, above store popovers opened before it. Hiding and
 * showing again puts it last in the stack. Engines without the Popover API keep the z-index.
 */
function raise(root: HTMLElement): void {
  try {
    leaveTopLayer(root);
    root.showPopover();
  } catch {
    // No Popover API: the card stays in the page at its z-index.
  }
}

function leaveTopLayer(root: HTMLElement): void {
  try {
    if (root.matches(":popover-open")) {
      root.hidePopover();
    }
  } catch {
    // No Popover API.
  }
}

/**
 * The hover card: one panel per page, built like the store's game hover popup, that lists every
 * kind of the chip under the pointer or focus: Steam's line for the kind, its details and the
 * developer's own text, then a line for each source of the entries: the developer, Valve.
 * Triggers register in a `WeakMap`; seven delegated listeners on the document serve every trigger
 * on the page. The card closes on `pagehide`.
 */
export function createHoverCard(
  doc: Document,
  i18n: MessageCatalog,
  options: HoverCardOptions = {},
): HoverCard {
  const view = doc.defaultView;
  // A document without a window never opens the card
  const delay = options.delay ?? (view === null ? () => () => undefined : timeout);
  const overflows = options.overflows ?? isClipped;
  const frame = options.frame ?? animationFrame(doc);
  const bindings = new WeakMap<Element, Binding>();

  let card: Card | undefined;
  let filled: readonly AnyDisclosed[] | undefined;
  /** The clamped quotes of the filled entries. */
  let quotes: HTMLElement[] = [];
  /** Whether the clamp hides part of a filled quote. */
  let clamped = false;
  let open: Open | undefined;
  let described: Described | undefined;
  /** The trigger a pending open is for, so moves inside it do not restart the delay. */
  let pending: Element | undefined;
  let cancel: (() => void) | undefined;
  /** Closed with Escape: stays closed until the pointer leaves it or focus moves. */
  let dismissed: Element | undefined;
  let placed: Placed | undefined;
  /** A follow is queued for the next frame. */
  let following = false;
  /** Where the last press went down; the focus it gives its link opens no card. */
  let pressed: Element | undefined;

  /** The date format of the catalog's locale, made when the first date is drawn. */
  let dateFormatter: Intl.DateTimeFormat | undefined;

  function dates(): Intl.DateTimeFormat {
    dateFormatter ??= dateFormat(i18n.locale);
    return dateFormatter;
  }

  function line(className: string, text: string): HTMLElement {
    return createElement(doc, "p", className, text);
  }

  function ensureCard(): Card {
    if (card !== undefined) {
      if (!card.root.isConnected) {
        doc.body.append(card.root);
      }
      return card;
    }
    const root = createElement(doc, "div", "tks-hovercard");
    root.id = HOVER_CARD_ID;
    root.setAttribute("role", "tooltip");
    root.setAttribute("popover", "manual");
    root.hidden = true;
    const more = line("tks-hovercard-more", i18n.t("badge_card_more"));
    more.hidden = true;
    doc.body.append(root);
    card = { root, more };
    return card;
  }

  /** One line of an entry: catalog copy, or the developer's text through `textContent`. */
  function detailLine(detail: KindDetail): HTMLElement {
    switch (detail.kind) {
      case "message":
        return line("tks-hovercard-detail", i18n.t(detail.key));
      case "text":
        return line("tks-hovercard-detail", detail.text);
      case "quote": {
        const quote = createElement(doc, "div", "tks-hovercard-notes");
        fillNotes(quote, detail.text, detail.markup, i18n);
        quotes.push(quote);
        return quote;
      }
      case "labeled": {
        const labeled = line("tks-hovercard-service", i18n.t(detail.key));
        const name = createElement(doc, "span", "tks-hovercard-service-name", detail.text);
        labeled.append(" ", name);
        return labeled;
      }
      case "dated":
        return line(
          "tks-hovercard-detail",
          i18n.t(detail.key, { date: dates().format(detail.time * MS_PER_SECOND) }),
        );
    }
  }

  /**
   * A kind's entry. A line that only repeats the heading, as PvP does, is left out. A full game's
   * disclosure shown for its demo says so under the heading.
   */
  function entry(verdict: AnyDisclosed): HTMLElement {
    const heading = i18n.t(KIND_BY_ID[verdict.kind].messages.heading);
    const node = createElement(doc, "div", "tks-hovercard-entry");
    node.setAttribute(KIND_ATTRIBUTE, verdict.kind);
    node.append(
      line("tks-hovercard-title", heading),
      ...(verdict.fullGame === true
        ? [line("tks-hovercard-full-game", i18n.t(fullGameLine(verdict)))]
        : []),
      ...kindDetails(verdict)
        .filter((detail) => !(detail.kind === "message" && i18n.t(detail.key) === heading))
        .map(detailLine),
    );
    return node;
  }

  /** The closing lines for the entries, once each: the developer's, then each Valve kind's. */
  function sources(entries: readonly AnyDisclosed[]): HTMLElement[] {
    const keys = new Set<BareMessageKey>(
      entries.every(fromValve) ? [] : ["badge_card_declared"],
    );
    for (const verdict of entries) {
      keys.add(sourceLine(verdict));
    }
    return Array.from(keys, (key) => line("tks-hovercard-source", i18n.t(key)));
  }

  /** Rebuilds the shown card for other verdicts; the same verdicts keep what is there. */
  function fill(target: Card, { entries, ownPage }: Binding): void {
    if (filled === undefined || !sameList(filled, entries)) {
      filled = entries;
      quotes = [];
      target.root.replaceChildren(
        ...entries.map(entry),
        target.more,
        ...sources(entries),
      );
      // Measured once per fill, on the shown card: the clamp depends on the text and the width.
      target.more.hidden = true;
      clamped = quotes.some(overflows);
    }
    target.more.hidden = ownPage || !clamped;
  }

  function release(): void {
    if (described === undefined) {
      return;
    }
    const { element, previous } = described;
    described = undefined;
    if (previous === null) {
      element.removeAttribute(DESCRIBED_BY);
    } else {
      element.setAttribute(DESCRIBED_BY, previous);
    }
  }

  function describe(element: Element): void {
    const previous = element.getAttribute(DESCRIBED_BY);
    described = { element, previous };
    element.setAttribute(
      DESCRIBED_BY,
      previous === null || previous === "" ? HOVER_CARD_ID : `${previous} ${HOVER_CARD_ID}`,
    );
  }

  function clearTimer(): void {
    cancel?.();
    cancel = undefined;
    pending = undefined;
  }

  function schedule(ms: number, callback: () => void): void {
    clearTimer();
    cancel = delay(() => {
      cancel = undefined;
      pending = undefined;
      callback();
    }, ms);
  }

  function close(): void {
    clearTimer();
    release();
    open = undefined;
    doc.documentElement.removeAttribute(OPEN_MARK);
    if (card !== undefined) {
      card.root.hidden = true;
      leaveTopLayer(card.root);
    }
  }

  /** The focused element that holds the trigger, when the pointer opens a card over a focus. */
  function focusedAround(trigger: Element): Element | undefined {
    const active = doc.activeElement;
    return active !== null && active !== doc.body && active.contains(trigger) ? active : undefined;
  }

  function show(trigger: Element, via: Via, focused?: Element): void {
    const binding = bindings.get(trigger);
    if (binding === undefined || binding.entries.length === 0 || !trigger.isConnected) {
      close();
      return;
    }
    clearTimer();
    release();
    const target = ensureCard();
    target.root.hidden = false;
    raise(target.root);
    fill(target, binding);
    const owner = focused ?? focusedAround(trigger);
    if (owner !== undefined) {
      describe(owner);
    }
    place(target, trigger);
    doc.documentElement.setAttribute(OPEN_MARK, "open");
    open = { trigger, via };
  }

  /** Puts the card next to its trigger: reads trigger, card, viewport and offset, then writes. */
  function place(target: Card, trigger: Element): void {
    const box = trigger.getBoundingClientRect();
    const size = target.root.getBoundingClientRect();
    const token = Number.parseFloat(
      view?.getComputedStyle(target.root).getPropertyValue(OFFSET_TOKEN) ?? "",
    );
    placed = {
      size: { width: size.width, height: size.height },
      offset: Number.isFinite(token) ? token : 0,
      align: trigger.classList.contains("tks-compact") ? "end" : "start",
    };
    write(target, placeCard(box, placed.size, viewportSize(), placed.offset, placed.align));
  }

  function viewportSize(): Size {
    return { width: doc.documentElement.clientWidth, height: doc.documentElement.clientHeight };
  }

  function write(target: Card, position: CardPosition): void {
    target.root.style.left = `${position.left}px`;
    target.root.style.top = `${position.top}px`;
    target.root.setAttribute("data-tks-side", position.side);
  }

  /**
   * Moves a focus-opened card with its trigger, once per frame and with one read of the trigger's
   * box. A trigger that left the viewport closes the card.
   */
  function follow(): void {
    if (following) {
      return;
    }
    following = true;
    frame(() => {
      following = false;
      if (open?.via !== "focus" || card === undefined || placed === undefined) {
        return;
      }
      const box = open.trigger.getBoundingClientRect();
      const viewport = viewportSize();
      const outside = box.bottom <= 0 || box.top >= viewport.height || box.right <= 0
        || box.left >= viewport.width;
      if (!open.trigger.isConnected || outside) {
        close();
        return;
      }
      write(card, placeCard(box, placed.size, viewport, placed.offset, placed.align));
    });
  }

  /** The registered trigger at or around an element. */
  function triggerAt(element: Element): Element | undefined {
    const node = element.closest(TRIGGER_SELECTOR);
    return node !== null && bindings.has(node) ? node : undefined;
  }

  /** A focused store link that holds a badge: a search row or a capsule link. */
  function triggerIn(element: Element): Element | undefined {
    if (element.tagName !== "A") {
      return undefined;
    }
    for (const node of element.querySelectorAll(TRIGGER_SELECTOR)) {
      if (bindings.has(node)) {
        return node;
      }
    }
    return undefined;
  }

  function onPointerOver(event: Event): void {
    const element = asElement(event.target);
    if (element === undefined) {
      return;
    }
    if (card?.root.contains(element) === true) {
      if (open !== undefined) {
        clearTimer();
      }
      return;
    }
    const trigger = triggerAt(element);
    if (trigger === undefined) {
      dismissed = undefined;
      if (open === undefined) {
        clearTimer();
      } else if (open.via === "pointer" && pending === undefined && cancel === undefined) {
        schedule(CLOSE_DELAY, close);
      }
      return;
    }
    if (trigger === dismissed) {
      return;
    }
    dismissed = undefined;
    if (open?.trigger === trigger) {
      clearTimer();
    } else if (open !== undefined) {
      show(trigger, "pointer");
    } else if (pending !== trigger) {
      schedule(OPEN_DELAY, () => {
        show(trigger, "pointer");
      });
      pending = trigger;
    }
  }

  function onPointerOut(event: Event): void {
    if (!("relatedTarget" in event) || event.relatedTarget !== null) {
      return;
    }
    // The pointer left the window.
    dismissed = undefined;
    if (open?.via === "focus") {
      clearTimer();
    } else {
      close();
    }
  }

  /** Records the press; a press closes a card that focus opened. */
  function onPointerDown(event: Event): void {
    pressed = asElement(event.target);
    if (open?.via === "focus") {
      close();
    }
  }

  function onFocusIn(event: Event): void {
    const press = pressed;
    pressed = undefined;
    const element = asElement(event.target);
    if (element === undefined || card?.root.contains(element) === true) {
      return;
    }
    dismissed = undefined;
    // A card opened by a press's focus would cover the capsule and take the click.
    const trigger = triggerAt(element)
      ?? (press !== undefined && element.contains(press) ? undefined : triggerIn(element));
    if (trigger !== undefined) {
      show(trigger, "focus", element);
    } else if (open?.via === "focus") {
      close();
    }
  }

  function onFocusOut(event: Event): void {
    if (open?.via !== "focus") {
      return;
    }
    const next = "relatedTarget" in event ? event.relatedTarget : null;
    const element = next instanceof Element ? next : undefined;
    if (element === undefined || card?.root.contains(element) !== true) {
      close();
    }
  }

  function onKeyDown(event: Event): void {
    pressed = undefined;
    if (!("key" in event) || event.key !== ESCAPE) {
      return;
    }
    if (open !== undefined) {
      dismissed = open.trigger;
    }
    close();
  }

  function onScroll(event: Event): void {
    if (open === undefined && pending === undefined) {
      return;
    }
    const element = asElement(event.target);
    if (card !== undefined && element !== undefined && card.root.contains(element)) {
      return;
    }
    // Focus scrolls its target into view, so a focus-opened card follows it instead of closing.
    if (open?.via === "focus") {
      follow();
    } else {
      close();
    }
  }

  const listeners = [
    ["pointerover", onPointerOver],
    ["pointerout", onPointerOut],
    ["pointerdown", onPointerDown],
    ["focusin", onFocusIn],
    ["focusout", onFocusOut],
    ["keydown", onKeyDown],
    ["scroll", onScroll],
  ] as const;
  const capture = { capture: true, passive: true } as const;
  for (const [type, listener] of listeners) {
    doc.addEventListener(type, listener, capture);
  }
  view?.addEventListener("pagehide", close);

  return {
    bind(trigger, entries, ownPage = false) {
      bindings.set(trigger, { entries, ownPage });
    },
    stop() {
      close();
      for (const [type, listener] of listeners) {
        doc.removeEventListener(type, listener, capture);
      }
      view?.removeEventListener("pagehide", close);
      detach(card?.root);
      card = undefined;
      filled = undefined;
      quotes = [];
      pressed = undefined;
    },
  };
}
