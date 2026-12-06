import { animationFrame, detach, type FramePhases, framePhases } from "../dom";
import { listFormat } from "../i18n/intl";
import { facetOf } from "../kinds/facets";
import type { KindId } from "../kinds/id";
import type { TagKind } from "../kinds/kind";
import type { ChipWords } from "../kinds/kind-settings";
import { registryOrder } from "../kinds/order";
import { KIND_BY_ID } from "../kinds/registry";
import type { AnyDisclosed } from "../kinds/verdicts";
import { sameList } from "../lists";
import type { MessageCatalog } from "../ports";
import { createElement, TRUE } from "./element";
import type { BadgeSlot, CompactSize, HostRenderer } from "./host";
import type { CardTriggers } from "./hover-card";
import { KIND_ATTRIBUTE } from "./kind-attributes";
import { type ChipText, chipText, entryName } from "./kind-details";

/** Compact badge tiers by image box (components.mdx, section 2). Smaller images get none. */
const TEXT_MIN_WIDTH = 180;
const TEXT_MIN_HEIGHT = 32;
const LARGE_MIN_WIDTH = 400;
const LARGE_MIN_HEIGHT = 150;

/** The compact badge tier for an image box, or undefined when the image is too small for one. */
export function compactSize(width: number, height: number): CompactSize | undefined {
  if (width < TEXT_MIN_WIDTH || height < TEXT_MIN_HEIGHT) {
    return undefined;
  }
  return width >= LARGE_MIN_WIDTH && height >= LARGE_MIN_HEIGHT ? "large" : "text";
}

/** Written on a compact group: how far the store's text reaches into the image (CSS). */
export const RESERVE_PROPERTY = "--tks-compact-reserve";
/**
 * Set on a group that folds until the next frame's fit check. CSS hides a `pending` group; a group
 * whose image narrowed stays in view as `check`.
 */
export const FIT_ATTRIBUTE = "data-tks-fit";

/** Set on a full group in a row with one line for its chips; CSS keeps the group to that line. */
export const FOLD_ATTRIBUTE = "data-tks-fold";

/** The person's text for a kind's chips; small images (`compact`) take the short one first. */
export function ownText(
  words: ChipWords | undefined,
  id: KindId,
  compact?: boolean,
): string | undefined {
  const own = words?.[id];
  return compact === true ? own?.chipCompact ?? own?.chip : own?.chip;
}

/** A verdict's chip, in the person's words for the kind when there are some. */
function verdictText(
  i18n: MessageCatalog,
  verdict: AnyDisclosed,
  words: ChipWords | undefined,
  compact?: boolean,
): ChipText {
  const own = ownText(words, verdict.kind, compact);
  return chipText(i18n, KIND_BY_ID[verdict.kind], facetOf(verdict), own);
}

/** The "+N" chip's text for the kinds that did not fit; its name lists Steam's words for each. */
function moreText(
  i18n: MessageCatalog,
  list: Intl.ListFormat,
  folded: readonly AnyDisclosed[],
): ChipText {
  const label = i18n.t("kind_chip_more", { count: String(folded.length) });
  const kinds = list.format(folded.map((verdict) => entryName(i18n, verdict)));
  const name = i18n.t("kind_chip_name", {
    chip: label,
    heading: i18n.plural("kind_chip_more_name", folded.length, { kinds }),
  });
  return { label, name };
}

/**
 * A chip: the short text, which screen readers skip, and the accessible name read instead. The
 * name starts with the visible text and goes on with Steam's full line. A kind's chip carries the
 * kind, so the style rules can switch its badges off.
 */
export function createChipElement(
  doc: Document,
  text: ChipText,
  className: string,
  labelClass: string,
  kind?: KindId,
): HTMLElement {
  const chip = createElement(doc, "span", className);
  if (kind !== undefined) {
    chip.setAttribute(KIND_ATTRIBUTE, kind);
  }
  const label = createElement(doc, "span", labelClass, text.label);
  label.setAttribute("aria-hidden", TRUE);
  chip.append(label, createElement(doc, "span", "tks-vh", text.name));
  return chip;
}

/** The full badge's chip, in the store's deal label look. The tag section reuses it. */
export function createChip(
  doc: Document,
  i18n: MessageCatalog,
  verdict: AnyDisclosed,
  words?: ChipWords,
): HTMLElement {
  return createChipElement(
    doc,
    verdictText(i18n, verdict, words),
    "tks-badge",
    "tks-badge-label",
    verdict.kind,
  );
}

/** The `span.tks-chips` that holds chips of one size, so a row or a section places them as one. */
export function createChipGroup(doc: Document, size: BadgeSlot["kind"]): HTMLElement {
  const group = createElement(doc, "span", "tks-chips");
  group.setAttribute("data-tks-chips", size);
  return group;
}

/** What a host's chips stand for and where they go. */
interface Draw {
  /** The disclosed verdicts the chips stand for, in chip order. */
  readonly present: readonly AnyDisclosed[];
  readonly slot: BadgeSlot;
  readonly maxChips: number;
  /** The kind chips drawn before the "+N" chip: `maxChips`, less those folded to fit. */
  readonly shown: number;
  /** The person's chip text the chips were drawn with. */
  readonly words: ChipWords | undefined;
}

interface Drawn extends Draw {
  /** The `span.tks-chips` that holds this host's chips. */
  readonly group: HTMLElement;
  /** The group in view that `group` replaces once it passes its fit check. */
  readonly replaces: HTMLElement | undefined;
}

/** Caps a compact group at the reach of the store's text, in pixels; 0 lifts the cap. */
function setReserve(group: HTMLElement, reserve: number): void {
  if (reserve > 0) {
    group.style.setProperty(RESERVE_PROPERTY, `${String(reserve)}px`);
  } else {
    group.style.removeProperty(RESERVE_PROPERTY);
  }
}

/** Whether two slots differ at most in the width of their image box. */
function sameSlot(a: BadgeSlot, b: BadgeSlot): boolean {
  return a.anchor === b.anchor && a.position === b.position
    && (a.kind === "full"
      ? b.kind === "full" && a.fold === b.fold
      : b.kind === "compact" && a.size === b.size && a.reserve === b.reserve);
}

/**
 * Whether a kind chip cut short folds into "+N". An image keeps none, a one-line row keeps its
 * first, and a row that wraps keeps all.
 */
function folds({ slot, shown }: Draw): boolean {
  return slot.kind === "compact" ? shown > 0 : slot.fold && shown > 1;
}

/** The width of a compact slot's image box; 0 for a full slot. */
function widthOf(slot: BadgeSlot): number {
  return slot.kind === "compact" ? slot.width : 0;
}

/** Whether a chip is as wide as its own cap, which cuts a long text in any room. */
function atCap(chip: Element | null): boolean {
  if (chip === null) {
    return false;
  }
  // "none" parses to NaN, which no width reaches; half a pixel absorbs subpixel rounding.
  const cap = chip.ownerDocument.defaultView?.getComputedStyle(chip).maxInlineSize ?? "none";
  return chip.getBoundingClientRect().width >= Number.parseFloat(cap) - 0.5;
}

/** Whether a chip of the group shows its text cut short for lack of room. */
function cutShort(group: Element): boolean {
  for (const label of group.querySelectorAll(".tks-compact-label, .tks-badge-label")) {
    if (label.scrollWidth > label.clientWidth && !atCap(label.parentElement)) {
      return true;
    }
  }
  return false;
}

/**
 * Whether the lists draw the same chips: the same kinds and values in the same order, which makes
 * a new tag order a change.
 */
function sameChips(a: readonly AnyDisclosed[], b: readonly AnyDisclosed[]): boolean {
  return sameList(a, b, (x, y) => x.kind === y.kind && facetOf(x) === facetOf(y));
}

export interface BadgeRendererOptions {
  /** The kinds in the person's tag order; the registry's order by default. */
  readonly order?: () => readonly TagKind[];
  /** The person's chip text, a new object only when a text changed. */
  readonly words?: () => ChipWords;
  /**
   * Runs the fit check's reads, then its writes; one per `requestAnimationFrame` by default. The
   * capsule UI shares it, which keeps every read of a frame before its writes.
   */
  readonly frame?: FramePhases;
  /** Whether a folding group shows a chip's text cut short; reads the labels' widths by default. */
  readonly overflows?: (group: Element) => boolean;
}

/**
 * Draws a host's chips in the slot its placement chose: one text chip for each kind that is
 * disclosed, not ignored and shown by its settings, in the person's tag order. A placement shows
 * the first `maxChips` of them; a "+N" chip stands for the rest. On an image or a one-line row, a
 * kind chip that does not fit whole folds into the "+N" chip too, checked in the next frame, down
 * to the chips the slot keeps. A wider image draws a folded group again; any other new width checks
 * the group in place. Chips in view stay until the group that replaces them has passed its check.
 * Each chip shows the person's text when there is one. Every chip registers with the hover card,
 * which lists all the kinds. A host with no such kind loses its chips. The chips of a host sit in
 * one group, so a refresh removes and places them as one.
 */
export function createBadgeRenderer(
  doc: Document,
  i18n: MessageCatalog,
  card: CardTriggers,
  options: BadgeRendererOptions = {},
): HostRenderer {
  const { words } = options;
  const order = options.order ?? registryOrder;
  const frame = options.frame ?? framePhases(animationFrame(doc));
  const overflows = options.overflows ?? cutShort;
  const list = listFormat(i18n.locale);
  const drawn = new WeakMap<Element, Drawn>();
  /** Hosts whose chips wait for the next frame to check that they fit. */
  let fitting = new Set<Element>();

  function chipFor(slot: BadgeSlot, text: ChipText, kind?: KindId): HTMLElement {
    if (slot.kind === "full") {
      return createChipElement(doc, text, "tks-badge", "tks-badge-label", kind);
    }
    const chip = createChipElement(doc, text, "tks-compact", "tks-compact-label", kind);
    chip.setAttribute("data-tks-size", slot.size);
    return chip;
  }

  function build({ slot, present, shown, words: texts }: Draw): HTMLElement {
    const group = createChipGroup(doc, slot.kind);
    const compact = slot.kind === "compact" && slot.size === "text";
    for (const verdict of present.slice(0, shown)) {
      group.append(chipFor(slot, verdictText(i18n, verdict, texts, compact), verdict.kind));
    }
    if (present.length > shown) {
      group.append(chipFor(slot, moreText(i18n, list, present.slice(shown))));
    }
    if (slot.kind === "compact") {
      setReserve(group, slot.reserve);
    } else if (slot.fold) {
      group.setAttribute(FOLD_ATTRIBUTE, TRUE);
    }
    return group;
  }

  /** Compact chips inside the capsule's own link take the link's pointer and open the card. */
  function linkCompact(group: HTMLElement, host: Element): void {
    const link = group.parentElement?.closest("a");
    if (link !== null && link !== undefined && (host.contains(link) || link.contains(host))) {
      group.setAttribute("data-tks-in-link", TRUE);
    }
  }

  function bind(group: HTMLElement, present: readonly AnyDisclosed[]): void {
    for (const chip of group.children) {
      card.bind(chip, present);
    }
  }

  /** Queues the host's group for the next fit check. */
  function check(host: Element): void {
    fitting.add(host);
    if (fitting.size === 1) {
      frame.read(fit);
    }
  }

  /**
   * Places a host's chips. Kind chips that fold wait hidden for the next fit check. On an image,
   * `replaces`, the group in view, stays until they pass it; a row's goes at once, as both groups
   * would take a line.
   */
  function place(host: Element, draw: Draw, replaces?: HTMLElement): void {
    const group = build(draw);
    draw.slot.anchor.insertAdjacentElement(draw.slot.position, group);
    if (draw.slot.kind === "compact") {
      linkCompact(group, host);
    }
    const waits = folds(draw);
    if (waits) {
      group.setAttribute(FIT_ATTRIBUTE, "pending");
    }
    bind(group, draw.present);
    const holds = waits && draw.slot.kind === "compact";
    if (!holds) {
      detach(replaces);
    }
    drawn.set(host, { ...draw, group, replaces: holds ? replaces : undefined });
    if (waits) {
      check(host);
    }
  }

  /**
   * Draws a host's chips anew. The group in view stays until the new one passes its fit check,
   * capped at once by the new reach of the store's text.
   */
  function redraw(host: Element, current: Drawn | undefined, draw: Draw): void {
    const inView = current?.group.getAttribute(FIT_ATTRIBUTE) === "pending"
      ? current.replaces
      : current?.group;
    if (current?.group !== inView) {
      detach(current?.group);
    }
    if (inView !== undefined && draw.slot.kind === "compact") {
      setReserve(inView, draw.slot.reserve);
    }
    place(host, draw, inView);
  }

  /**
   * Keeps a host's group for its new slot. A new width checks the group in view: the chip text
   * follows the window's width, not the image's. A group that still waits for its check, as after
   * it left the page and came back, waits again.
   */
  function keep(
    host: Element,
    current: Drawn,
    present: readonly AnyDisclosed[],
    slot: BadgeSlot,
  ): void {
    if (!sameList(current.present, present)) {
      bind(current.group, present);
    }
    drawn.set(host, { ...current, present, slot });
    const { group } = current;
    if (
      widthOf(slot) !== widthOf(current.slot) && folds(current)
      && !group.hasAttribute(FIT_ATTRIBUTE)
    ) {
      group.setAttribute(FIT_ATTRIBUTE, "check");
    }
    if (group.hasAttribute(FIT_ATTRIBUTE)) {
      check(host);
    }
  }

  /**
   * Reads every waiting group and returns the write. Where a chip shows its text cut short, one
   * more kind chip folds into "+N" and the group waits for another check. The others show.
   */
  function fit(): () => void {
    const hosts = fitting;
    fitting = new Set();
    const checks: { readonly host: Element; readonly current: Drawn; readonly short: boolean; }[] =
      [];
    for (const host of hosts) {
      const current = drawn.get(host);
      if (current?.group.isConnected === true && current.group.hasAttribute(FIT_ATTRIBUTE)) {
        checks.push({ host, current, short: overflows(current.group) });
      }
    }
    return () => {
      for (const { host, current, short } of checks) {
        if (drawn.get(host) !== current) {
          continue;
        }
        if (short && folds(current)) {
          redraw(host, current, { ...current, shown: current.shown - 1 });
        } else {
          current.group.removeAttribute(FIT_ATTRIBUTE);
          detach(current.replaces);
          drawn.set(host, { ...current, replaces: undefined });
        }
      }
    };
  }

  return {
    render({ host, verdicts, allowed, badged, slot, maxChips }) {
      let present: AnyDisclosed[] | undefined;
      for (const kind of order()) {
        const verdict = verdicts[kind.id];
        if (verdict.state === "disclosed" && !allowed[kind.id] && badged[kind.id]) {
          (present ??= []).push(verdict);
        }
      }
      const current = drawn.get(host);
      const texts = words?.();
      if (present === undefined || slot === undefined) {
        detach(current?.group);
        detach(current?.replaces);
        drawn.delete(host);
        return;
      }
      const shown = Math.min(maxChips, present.length);
      if (
        current !== undefined && current.group.isConnected && sameSlot(current.slot, slot)
        && current.maxChips === maxChips && current.words === texts
        && sameChips(current.present, present)
        && (current.shown === shown || widthOf(slot) <= widthOf(current.slot))
      ) {
        keep(host, current, present, slot);
        return;
      }
      redraw(host, current, { present, slot, maxChips, shown, words: texts });
    },
  };
}
