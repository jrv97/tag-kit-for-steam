import { releaseNotesUrl } from "../feedback-links";
import type { MessageCatalog } from "../ports";
import { cardButton } from "./card-parts";
import { newTabLink, plainButton } from "./element";
import { parseIcon } from "./icon";
import type { ControlContext } from "./kind-controls";
import type { ReleaseNotice } from "./release-notice";

/** The product heading above the cards: name, version and, where an icon file ships, the icon. */
export interface SettingsHeader {
  /** The release version, from `package.json` through the manifest or the userscript header. */
  readonly version: string;
  /** The icon shown at 32px: `icon-48.png` on the page, `icon-32.png` in the popup. */
  readonly iconUrl?: string;
  /** Said once in the popup: the intro under the header, or the update line for the version. */
  readonly notice?: ReleaseNotice;
}

/** What the header draws with, and what it draws beside the product name. */
interface HeaderParts extends Pick<ControlContext, "doc" | "element" | "i18n" | "prefix"> {
  /** The power switch, before the gear. */
  readonly power: HTMLElement;
  /** The full options page behind the popup's gear; no gear without it. */
  readonly allSettingsUrl: string | undefined;
  /** Draws the Go back button, for a page that has a way back. */
  readonly goBack: boolean;
}

/** Marks the gear, which opens the full settings on the tab shown last. */
export const OPEN_SETTINGS_ATTRIBUTE = "data-tks-open-settings";
/** An original gear, eight teeth around a hole on a 48 unit grid (`parseIcon`). */
const GEAR_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">'
  + '<path fill-rule="evenodd" d="M40 26 45 30 43 35 37 34 34 37 35 43 30 45 26 40 22 40 18 45 '
  + "13 43 14 37 11 34 5 35 3 30 8 26 8 22 3 18 5 13 11 14 14 11 13 5 18 3 22 8 26 8 30 3 35 5 34 "
  + '11 37 14 43 13 45 18 40 22ZM31 24a7 7 0 1 0-14 0 7 7 0 1 0 14 0Z"/></svg>';

/** The header icon's rendered size in CSS pixels (components.mdx section 6). */
const ICON_SIZE = 32;

/** The way to every setting: a gear that links to their page, or a button without one. */
export function settingsGear(doc: Document, i18n: MessageCatalog, url?: string): HTMLElement {
  const gear = url === undefined
    ? plainButton(doc, "tks-gear")
    : newTabLink(doc, "tks-gear", url);
  gear.setAttribute(OPEN_SETTINGS_ATTRIBUTE, "");
  gear.title = i18n.t("options_all_settings");
  gear.setAttribute("aria-label", gear.title);
  const icon = parseIcon(doc, GEAR_SVG);
  if (icon !== undefined) {
    gear.append(icon);
  }
  return gear;
}

/** The header, then the intro on a popup's first open, and the header's Go back when drawn. */
export function settingsHeader(info: SettingsHeader, parts: HeaderParts): {
  readonly nodes: readonly HTMLElement[];
  readonly goBack: HTMLButtonElement | undefined;
} {
  const { doc, element, i18n, prefix } = parts;

  /** The version, or once after an update the version it updated to and a link to its notes. */
  function versionLine({ version, notice }: SettingsHeader): HTMLElement {
    if (notice !== "updated") {
      return element("div", "tks-options-version", i18n.t("options_version", { version }));
    }
    const updated = element(
      "span",
      "tks-options-updated",
      i18n.t("options_version_updated", {
        version,
      }),
    );
    updated.id = `${prefix}updated`;
    const notes = newTabLink(doc, "", releaseNotesUrl(version), i18n.t("options_whats_new"));
    notes.setAttribute("aria-describedby", updated.id);
    const line = element("div", "tks-options-version");
    // The gap spaces them on screen; the space keeps copied text apart.
    line.append(updated, " ", notes);
    return line;
  }

  const node = element("header", "tks-options-header");
  if (info.iconUrl !== undefined) {
    const icon = element("img");
    icon.src = info.iconUrl;
    icon.alt = "";
    icon.width = ICON_SIZE;
    icon.height = ICON_SIZE;
    node.append(icon);
  }
  const text = element("div");
  text.append(element("h1", "tks-options-title", i18n.t("ext_name")), versionLine(info));
  node.append(text);
  node.append(parts.power);
  if (parts.allSettingsUrl !== undefined) {
    node.append(settingsGear(doc, i18n, parts.allSettingsUrl));
  }
  const goBack = parts.goBack ? cardButton(doc, i18n.t("options_go_back"), "undo-2") : undefined;
  if (goBack !== undefined) {
    node.append(goBack);
  }
  const nodes = info.notice === "intro"
    ? [node, element("p", "tks-intro", i18n.t("options_intro"))]
    : [node];
  return { nodes, goBack };
}
