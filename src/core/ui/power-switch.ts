import type { MessageCatalog } from "../ports";
import { createElement } from "./element";
import { parseIcon } from "./icon";

export interface PowerSwitch {
  /** The switch and, under it, whatever the form adds, such as its error line. */
  readonly element: HTMLElement;
  readonly button: HTMLButtonElement;
  /** Shows the stored state in `aria-checked`, which also draws the icon. */
  sync(on: boolean): void;
}

/**
 * An original power symbol: a stroke from the top into a ring open at the top. The slash shows
 * while the switch is off, so the state never rests on color alone.
 */
const POWER_SVG = '<svg class="tks-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
  + '<path d="M12 3v9"/><path d="M16.93 6.7A8 8 0 1 1 7.07 6.7"/>'
  + '<path class="tks-power-slash" d="M3 3l18 18"/></svg>';

/**
 * The power switch of the whole extension on store pages: an icon button with `role="switch"`.
 * Its name says what the switch runs; a screen reader adds the state from `aria-checked`.
 */
export function createPowerSwitch(doc: Document, i18n: MessageCatalog): PowerSwitch {
  const element = createElement(doc, "div", "tks-power");
  const button = createElement(doc, "button", "tks-power-button");
  button.type = "button";
  button.setAttribute("role", "switch");
  button.title = i18n.t("options_power_name");
  const icon = parseIcon(doc, POWER_SVG);
  const name = createElement(doc, "span", "tks-vh", button.title);
  button.append(...(icon === undefined ? [] : [icon]), name);
  element.append(button);
  return {
    element,
    button,
    sync(on) {
      button.setAttribute("aria-checked", String(on));
    },
  };
}
