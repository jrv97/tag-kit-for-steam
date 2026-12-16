import { detach } from "../../core/dom";
import type { Catalogs } from "../../core/i18n/catalog";
import type { I18n } from "../../core/i18n/t";
import type { IgnoreLists } from "../../core/ignored";
import type { Logger } from "../../core/log";
import type { Clock, KeyValueStore } from "../../core/ports";
import type { ProgressSource } from "../../core/progress";
import type { StoredSettings } from "../../core/settings/settings-source";
import { elementFactory, secondaryButton } from "../../core/ui/element";
import {
  mountSettingsForm,
  type SettingsForm,
  type SettingsLayout,
} from "../../core/ui/settings-form";
import { OPEN_SETTINGS_ATTRIBUTE } from "../../core/ui/settings-header";
import { adoptStyles, DIALOG_CSS } from "../../core/ui/styles";
import type { TabId } from "../../core/ui/tab-id";
import type { UiState } from "../../core/ui/ui-state";
import { createFileTransfer } from "../shared/file-transfer";

export interface SettingsDialogDeps {
  readonly document: Document;
  /** Every setting in tabs, or quick settings: the toolbar popup's row per tag. */
  readonly layout: SettingsLayout;
  readonly i18n: I18n;
  /** Logs each failure the settings catch, with its cause. */
  readonly logger: Pick<Logger, "error">;
  readonly catalogs: Catalogs;
  readonly settings: StoredSettings;
  readonly lists: IgnoreLists;
  /** The tab last shown, kept in the manager's storage. */
  readonly uiState: UiState;
  /** The manager's storage, for the Lookup results and Reset cards. */
  readonly store: KeyValueStore;
  /** Dates a backup. */
  readonly clock: Clock;
  /** False when the manager cannot tell other tabs about a change; they apply it on reload. */
  readonly live: boolean;
  /** The running app's load progress, which the dialog shows live above the tabs. */
  readonly progress: ProgressSource;
  /** Runs after the dialog closes, when the page may need to read what it changed. */
  readonly onClose?: () => void;
}

const HOST_CLASS = "tks-dialog-host";
const CLOSE_ATTRIBUTE = "data-tks-close";

/**
 * Opens the settings in a modal `dialog` in a shadow root, which keeps store CSS out and ours in.
 * Closing it returns focus. A second call opens no second dialog.
 */
export async function openSettingsDialog(deps: SettingsDialogDeps): Promise<void> {
  const { document: doc, i18n } = deps;
  const open = doc.querySelector(`.${HOST_CLASS}`);
  if (open !== null) {
    // The full settings asked for over quick settings: what the gear does
    if (deps.layout === "tabs") {
      open.shadowRoot?.querySelector<HTMLElement>(`[${OPEN_SETTINGS_ATTRIBUTE}]`)?.click();
    }
    return;
  }
  const opener = doc.activeElement;

  const element = elementFactory(doc);
  const host = element("div", HOST_CLASS);
  const shadow = host.attachShadow({ mode: "open" });
  adoptStyles(shadow, DIALOG_CSS);

  const dialog = element("dialog");
  const title = element("h1", "tks-dialog-title", i18n.t("ext_name"));
  title.id = "tks-dialog-title";
  dialog.setAttribute("aria-labelledby", title.id);

  const close = secondaryButton(doc, i18n.t("userscript_close"));
  close.setAttribute(CLOSE_ATTRIBUTE, "");

  const powerSlot = element("div", "tks-dialog-power");
  const head = element("div", "tks-dialog-head");
  head.append(title, powerSlot, close);

  const formRoot = element("div");
  const body = element("div", "tks-dialog-body");
  body.append(formRoot);
  dialog.append(head, body);
  if (!deps.live) {
    dialog.append(element("p", "tks-dialog-note", i18n.t("userscript_reload_note")));
  }
  shadow.append(dialog);
  doc.body.append(host);

  const mount = (layout: SettingsLayout, tab?: TabId): Promise<SettingsForm> => {
    dialog.setAttribute("data-tks-view", layout);
    return mountSettingsForm(formRoot, {
      i18n,
      logger: deps.logger,
      settings: deps.settings,
      lists: deps.lists,
      uiState: deps.uiState,
      context: "popup",
      layout,
      locales: Object.keys(deps.catalogs),
      // The page around a modal dialog is inert, so the file input lives inside it
      backup: { files: createFileTransfer(dialog), clock: deps.clock },
      store: deps.store,
      progress: deps.progress,
      powerSlot,
      ...(tab === undefined ? {} : { initialTab: tab }),
      openSettings: (id) => {
        showTabs(id).catch((problem: unknown) => {
          deps.logger.error(problem);
        });
      },
    });
  };
  let form = await mount(deps.layout);
  let swapped = false;

  /** Turns quick settings into the tabs, on a tag's tab or the one shown last. */
  async function showTabs(id: TabId | undefined): Promise<void> {
    swapped = true;
    // The empty body keeps its height while the tabs read the settings
    dialog.style.minBlockSize = `${dialog.offsetHeight}px`;
    form.destroy();
    try {
      form = await mount("tabs", id);
    } finally {
      dialog.style.minBlockSize = "";
    }
    if (!dialog.open) {
      form.destroy();
      return;
    }
    formRoot.querySelector<HTMLElement>("[role=tab][aria-selected=true]")?.focus();
    if (id !== undefined) {
      await deps.uiState.setTab(id);
    }
  }

  // The second click of a double click would change a setting in the tabs that replaced the row
  dialog.addEventListener("click", (event) => {
    if (swapped && event.detail > 1) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    swapped = false;
  }, { capture: true });
  // The close button and the backdrop (a click on the dialog itself) share one listener
  dialog.addEventListener("click", (event) => {
    const target = event.target;
    const onClose = target instanceof Element && target.closest(`[${CLOSE_ATTRIBUTE}]`) !== null;
    if (onClose || target === dialog) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    form.destroy();
    detach(host);
    if (opener instanceof HTMLElement) {
      opener.focus();
    }
    deps.onClose?.();
  });
  dialog.showModal();
  close.focus();
}
