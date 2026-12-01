import { powerOn } from "../../core/settings/power";
import { SETTINGS_KEY } from "../../core/storage-keys";
import { ignore } from "./ignore";
import type { OnStorageChanged, StorageArea } from "./storage-area";
import { STORE_TAB_MESSAGE, STORE_TAB_OFF_MESSAGE } from "./store-tab-icon";

// The toolbar icon is dimmed by the manifest's default (ADR 0027). A store page names its tab to
// the background script with the state of the power switch, and the script sets the normal icon
// there while the switch is on (ADR 0036). Both browsers drop a tab's icon on its next
// cross-document navigation, which brings the dimmed default back.

/** The window of a store page, as far as the announcement listens to it. */
export interface StorePage extends Pick<Window, "addEventListener"> {
  readonly document: EventTarget;
}

/** What the announcement reads the switch from and sends its message through. */
export interface StoreTabLink {
  readonly area: Pick<StorageArea, "get">;
  readonly onChanged: OnStorageChanged;
  readonly send: (message: string) => Promise<unknown>;
}

/** Whether the page still renders out of sight; DOM typings lack `prerendering`. */
function prerendering(page: StorePage): boolean {
  return "prerendering" in page.document && page.document.prerendering === true;
}

/**
 * Names the tab once the person sees the page, again on each return from the back/forward cache,
 * which restores a page without running its content scripts, and when the switch changes.
 */
export function announceStoreTab(page: StorePage, link: StoreTabLink): void {
  let last: Promise<unknown> = Promise.resolve();
  let sent: string | undefined;
  // One at a time, each reading the switch afresh, so the last message carries the last state.
  // A lost message, such as one from a page that outlived an extension update, changes nothing.
  const announce = (always: boolean): void => {
    last = last
      .then(async () => {
        const stored = (await link.area.get([SETTINGS_KEY]))[SETTINGS_KEY];
        const message = powerOn(stored) ? STORE_TAB_MESSAGE : STORE_TAB_OFF_MESSAGE;
        if (always || message !== sent) {
          await link.send(message);
          sent = message;
        }
      })
      .catch(ignore);
  };
  if (prerendering(page)) {
    page.document.addEventListener("prerenderingchange", () => {
      announce(true);
    }, { once: true });
  } else {
    announce(true);
  }
  page.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      announce(true);
    }
  });
  // Any other setting leaves the icon as it is
  link.onChanged((changes) => {
    if (SETTINGS_KEY in changes && !prerendering(page)) {
      announce(false);
    }
  });
}
