import type { MessageCatalog } from "../ports";
import { createElement } from "./element";
import { parseIcon } from "./icon";

/** Large above the popup's rows; compact in a header. */
export type PowerSize = "large" | "compact";

export interface PowerSwitch {
  /** The switch and, under it, whatever the form adds, such as its error line. */
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  /** Shows the stored state: checked, and the words on the button and in its name. */
  sync(on: boolean): void;
}

/** An original power symbol: a stroke from the top into a ring open at the top. */
const POWER_SVG = '<svg class="tks-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
  + '<path d="M12 3v9"/><path d="M16.93 6.7A8 8 0 1 1 7.07 6.7"/></svg>';

/**
 * The power switch of the whole extension on store pages: a button with `role="switch"`, an icon
 * and the state in words. Its name starts with those words, then says what the switch runs.
 */
export function createPowerSwitch(
  doc: Document,
  i18n: MessageCatalog,
  size: PowerSize,
): PowerSwitch {
  const element = createElement(doc, "div", "tks-power");
  element.setAttribute("data-tks-size", size);
  const button = createElement(doc, "button", "tks-power-button");
  button.type = "button";
  button.setAttribute("role", "switch");
  const icon = parseIcon(doc, POWER_SVG);
  // Both words stay in one grid cell, so the button keeps the width of the longer one
  const state = createElement(doc, "span", "tks-power-state");
  state.setAttribute("aria-hidden", String(true));
  const onWords = createElement(doc, "span", "tks-power-on");
  onWords.textContent = i18n.t("options_power_on");
  const offWords = createElement(doc, "span", "tks-power-off");
  offWords.textContent = i18n.t("options_power_off");
  state.append(onWords, offWords);
  const name = createElement(doc, "span", "tks-vh");
  button.append(...(icon === undefined ? [] : [icon]), state, name);
  element.append(button);
  return {
    element,
    button,
    sync(on) {
      button.setAttribute("aria-checked", String(on));
      const words = (on ? onWords : offWords).textContent;
      name.textContent = i18n.t("options_power_name", { state: words });
    },
  };
}
