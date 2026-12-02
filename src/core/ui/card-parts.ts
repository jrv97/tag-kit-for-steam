import type { BareMessageKey } from "../i18n/t";
import type { MessageCatalog } from "../ports";
import {
  createElement,
  errorLine,
  FIELD_ERROR,
  PRIMARY_VARIANT,
  secondaryButton,
  VARIANT_ATTRIBUTE,
} from "./element";
import { type FailureDeps, failureText } from "./failure";
import { withIcon } from "./icon";
import type { LucideName } from "./lucide";

// The parts the cards with actions share: Sample settings, Backup, Lookup results and Reset. Each
// card names its buttons' actions in an attribute of its own, and the form's one click listener on
// its root hands it each click (rule 13).

/** A card of the settings with buttons. */
export interface ActionCard {
  readonly section: HTMLElement;
  /** Runs the action of the clicked button when it is one of the card's; true then. */
  handle(target: EventTarget | null): boolean;
}

/** A secondary button with its text, and with a Lucide icon before it when given. */
export function cardButton(doc: Document, text: string, icon?: LucideName): HTMLButtonElement {
  if (icon === undefined) {
    return secondaryButton(doc, text);
  }
  return withIcon(secondaryButton(doc), icon, text);
}

/** A card's buttons, each naming one of its actions in an attribute of the card's own. */
export interface ActionButtons<A extends string> {
  readonly button: (action: A, label: BareMessageKey, icon?: LucideName) => HTMLButtonElement;
  /** The action the clicked element's button names, if it is one of the card's. */
  readonly actionOf: (target: EventTarget | null) => A | undefined;
}

/** The buttons of a card whose actions are `actions`, named in `attribute`. */
export function actionButtons<A extends string>(
  doc: Document,
  i18n: MessageCatalog,
  attribute: string,
  actions: readonly A[],
): ActionButtons<A> {
  return {
    button(action, label, icon) {
      const node = cardButton(doc, i18n.t(label), icon);
      node.setAttribute(attribute, action);
      return node;
    },
    actionOf(target) {
      const value = target instanceof Element
        ? target.closest(`[${attribute}]`)?.getAttribute(attribute)
        : undefined;
      return actions.find((action) => action === value);
    },
  };
}

/** A wrapping row of buttons; `end` puts it on the right, as the store's dialogs do. */
export function cardActions(
  doc: Document,
  buttons: readonly HTMLButtonElement[],
  end = false,
): HTMLElement {
  const row = createElement(doc, "div", "tks-card-actions");
  if (end) {
    row.setAttribute("data-tks-align", "end");
  }
  row.append(...buttons);
  return row;
}

/** A line of help or a note in a card. */
export function cardHelp(doc: Document, text: string): HTMLElement {
  return createElement(doc, "p", "tks-card-help", text);
}

/** The check a card opens before it changes anything. */
export interface ConfirmBox {
  /** The sunken box, hidden until `open`. */
  readonly node: HTMLElement;
  /** Fills the title and the list, shows the box and moves focus to its title. */
  open(title: string, lines: readonly string[]): void;
  close(): void;
}

interface ConfirmSpec {
  /** The id of the box's title, which takes focus without being a tab stop. */
  readonly id: string;
  /** The primary button, then Cancel. */
  readonly confirm: HTMLButtonElement;
  readonly cancel: HTMLButtonElement;
  /** A line under the list, when the check needs one. */
  readonly note?: string;
}

/** A check box: a title, a list of what the action does, an optional note and the two buttons. */
export function createConfirmBox(doc: Document, spec: ConfirmSpec): ConfirmBox {
  const title = createElement(doc, "p", "tks-confirm-title");
  title.id = spec.id;
  title.tabIndex = -1;
  const list = createElement(doc, "ul", "tks-confirm-list");
  spec.confirm.setAttribute(VARIANT_ATTRIBUTE, PRIMARY_VARIANT);
  const node = createElement(doc, "div", "tks-confirm");
  node.setAttribute("role", "group");
  node.setAttribute("aria-labelledby", title.id);
  node.hidden = true;
  node.append(
    title,
    list,
    ...(spec.note === undefined ? [] : [cardHelp(doc, spec.note)]),
    cardActions(doc, [spec.confirm, spec.cancel], true),
  );
  return {
    node,
    open(text, lines) {
      title.textContent = text;
      list.replaceChildren(...lines.map((line) => createElement(doc, "li", "", line)));
      node.hidden = false;
      title.focus();
    },
    close() {
      node.hidden = true;
      spec.confirm.disabled = false;
    },
  };
}

/** A card's guard while it writes: its clicks do nothing and its buttons are disabled. */
export interface Hold {
  /** Whether a write is running. */
  readonly busy: () => boolean;
  /**
   * Runs `work` with the buttons disabled. A rejection logs the failure `code` names, with its
   * cause, and resolves to its text; success resolves to undefined.
   */
  readonly run: (code: BareMessageKey, work: () => Promise<unknown>) => Promise<string | undefined>;
}

/** Holds `buttons` while a card writes, so no second write starts under the first. */
export function createHold(failure: FailureDeps, buttons: readonly HTMLButtonElement[]): Hold {
  let busy = false;

  function set(on: boolean): void {
    busy = on;
    for (const each of buttons) {
      each.disabled = on;
    }
  }

  return {
    busy: () => busy,
    async run(code, work) {
      set(true);
      try {
        await work();
        return undefined;
      } catch (problem: unknown) {
        return failureText(failure, code, {}, problem);
      } finally {
        set(false);
      }
    },
  };
}

/** The status line and the error line under a card's buttons. */
export interface CardReport {
  readonly nodes: readonly HTMLElement[];
  /** Shows a result, an error or both, and hides what it is not given. A result is also said. */
  readonly report: (result: string | undefined, failure?: string) => void;
}

export function createCardReport(doc: Document, announce: (text: string) => void): CardReport {
  const status = createElement(doc, "p", "tks-card-status");
  const error = errorLine(doc, FIELD_ERROR);
  status.hidden = true;

  function show(node: HTMLElement, text: string | undefined): void {
    node.hidden = text === undefined;
    node.textContent = text ?? "";
  }

  return {
    nodes: [status, error],
    report: (result, failure) => {
      show(status, result);
      show(error, failure);
      if (result !== undefined) {
        announce(result);
      }
    },
  };
}

/** A card and its title, a heading that takes focus without being a tab stop. */
export interface TitledCard {
  readonly section: HTMLElement;
  readonly heading: HTMLElement;
}

/** A card that holds only its title so far. Focus lands on the title after a restore. */
export function titledCard(
  doc: Document,
  title: string,
  id: string,
  level: "h2" | "h3" = "h3",
): TitledCard {
  const section = createElement(doc, "section", "tks-card");
  const heading = createElement(doc, level, "tks-card-title", title);
  heading.id = id;
  heading.tabIndex = -1;
  section.setAttribute("aria-labelledby", heading.id);
  section.append(heading);
  return { section, heading };
}
