import { localStorageArea, onLocalChanged, sendStoreTab } from "./ext";
import { announceStoreTab } from "./store-tab";

// Composition root of the store page's first content script, at `document_start` (ADR 0027). It
// names the tab to the background script as early as the page allows, with the power switch's
// state, so the icon turns normal only while the switch is on.

announceStoreTab(window, { area: localStorageArea, onChanged: onLocalChanged, send: sendStoreTab });
