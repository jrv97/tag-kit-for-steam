import { ignore } from "./ignore";

// The background script's only job (rule 3, ADR 0027): set the toolbar icon a store page asks for,
// normal while the power switch is on and dimmed while it is off (ADR 0036). It holds no state,
// reads no storage and answers nothing.

/** The message of a store tab while the power switch is on; the sender's tab is the store tab. */
export const STORE_TAB_MESSAGE = "tks-store-tab";
/** The message of a store tab while the power switch is off. */
export const STORE_TAB_OFF_MESSAGE = "tks-store-tab-off";

/** The icon of a store tab, by size; the manifest's `default_icon` names the dimmed set. */
export const STORE_TAB_ICON = { "16": "icons/icon-16.png", "32": "icons/icon-32.png" } as const;
/** The dimmed icon, the manifest's default, for a store tab while the power switch is off. */
export const STORE_TAB_OFF_ICON = {
  "16": "icons/icon-off-16.png",
  "32": "icons/icon-off-32.png",
} as const;

/** Icon files by size in pixels, as the manifest names them. */
export type IconPaths = Readonly<Record<string, string>>;

/** Hears each runtime message with the ID of the tab that sent it, if a tab sent it. */
export type OnTabMessage = (
  listener: (message: unknown, tabId: number | undefined) => void,
) => void;

/** Sets the toolbar icon of one tab until that tab loads another document. */
export type SetTabIcon = (tabId: number, paths: IconPaths) => Promise<unknown>;

/** The icon a message asks for; equality with a constant is the whole check. */
function iconFor(message: unknown): IconPaths | undefined {
  if (message === STORE_TAB_MESSAGE) {
    return STORE_TAB_ICON;
  }
  return message === STORE_TAB_OFF_MESSAGE ? STORE_TAB_OFF_ICON : undefined;
}

/** Sets the icon each store page asks for on its own tab. */
export function serveStoreTabs(onMessage: OnTabMessage, setTabIcon: SetTabIcon): void {
  onMessage((message, tabId) => {
    const paths = iconFor(message);
    if (tabId !== undefined && paths !== undefined) {
      // A tab closed before its icon changed keeps nothing to fix.
      setTabIcon(tabId, paths).catch(ignore);
    }
  });
}
