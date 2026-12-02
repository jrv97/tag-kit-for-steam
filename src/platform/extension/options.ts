import * as v from "valibot";
import { languageTag } from "../../core/i18n/intl";
import { readSettingsI18n } from "../../core/i18n/settings-i18n";
import type { BareMessageKey, I18n } from "../../core/i18n/t";
import { createIgnoreLists } from "../../core/ignored";
import { createLogger } from "../../core/log";
import type { KeyValueStore } from "../../core/ports";
import { parseSettings } from "../../core/settings/settings";
import { UI_STATE_KEY } from "../../core/storage-keys";
import { type RestoreReport, RestoreReportSchema } from "../../core/ui/backup-card";
import { checkRelease } from "../../core/ui/release-notice";
import { mountSettingsForm, type SettingsContext } from "../../core/ui/settings-form";
import { parseTabHash, tabHash, type TabId } from "../../core/ui/tab-id";
import { createUiState, decodeTabRequest, type UiState } from "../../core/ui/ui-state";
import { createFileTransfer } from "../shared/file-transfer";
import {
  browserTabs,
  connectActiveTab,
  extensionUrl,
  extensionVersion,
  localStorageArea,
  onLocalChanged,
  onSessionChanged,
  openOptionsPage,
  sessionStorageArea,
} from "./ext";
import { CATALOGS } from "./options.catalogs.gen";
import { createGoBack, recordOrigin } from "./origin-tab";
import { createExtensionSettings, createExtensionStore, touchesIgnoreLists } from "./store";
import { tabProgress } from "./tab-progress";

// The options page and the toolbar popup: one page, options.html, which the manifest opens as
// `options.html?context=popup` from the toolbar button. It mounts core's settings form into the
// body; options.html itself holds no copy, only `data-i18n` keys (rule 9).

const OPTIONS_PAGE = "options.html";
const CONTEXT_PARAM = "context";
const ICONS: Readonly<Record<SettingsContext, string>> = {
  page: "icons/icon-48.png",
  popup: "icons/icon-32.png",
};

/** The catalog keys options.html may name in `data-i18n`. */
const PAGE_KEYS = ["ext_name"] as const satisfies readonly BareMessageKey[];
const PageKeySchema = v.picklist(PAGE_KEYS);

const ContextSchema = v.picklist(["page", "popup"]);

function pageContext(): SettingsContext {
  const requested = new URLSearchParams(location.search).get(CONTEXT_PARAM);
  const parsed = v.safeParse(ContextSchema, requested);
  return parsed.success ? parsed.output : "page";
}

function fillText(doc: Document, i18n: I18n): void {
  doc.documentElement.lang = languageTag(i18n.locale);
  for (const node of doc.querySelectorAll("[data-i18n]")) {
    const key = v.safeParse(PageKeySchema, node.getAttribute("data-i18n"));
    if (key.success) {
      node.textContent = i18n.t(key.output);
    }
  }
}

/**
 * From a popup row or the gear: asks an open options page for the tab, if there is one, and
 * focuses it, or opens the page, which reads the same request. Without the API, the link's own
 * address opens in a new tab. The popup closes either way. The store tab under the popup goes
 * first to the session area, outside the try, so a failed write opens no second settings tab.
 */
async function openSettings(
  uiState: UiState,
  session: KeyValueStore,
  id: TabId | undefined,
  optionsUrl: string,
): Promise<void> {
  await recordOrigin(browserTabs, session);
  try {
    if (id !== undefined) {
      await uiState.requestTab(id, Date.now());
    }
    await openOptionsPage();
  } catch {
    open(id === undefined ? optionsUrl : `${optionsUrl}${tabHash(id)}`, "_blank", "noopener");
  }
  close();
}

async function main(): Promise<void> {
  const context = pageContext();
  const store = createExtensionStore(localStorageArea);
  const settings = createExtensionSettings(store, onLocalChanged);
  const clock = { now: () => Date.now() };
  const lists = createIgnoreLists(store, clock);
  const uiState = createUiState(store);
  const session = createExtensionStore(sessionStorageArea());
  const catalogs = CATALOGS;
  const page = context === "page";
  const version = extensionVersion();

  // On a failed read the page renders in the browser language and the form shows the error.
  // The popup reads its one-time notice beside the settings, so the first frame holds it.
  const [{ setting, i18n, failure }, release] = await Promise.all([
    readSettingsI18n(settings, catalogs, { browserLang: navigator.language }),
    page ? undefined : checkRelease(store, version),
  ]);
  const notice = release?.notice;
  const logger = createLogger(i18n, console, false);
  if (failure !== undefined) {
    logger.error(failure.problem);
  }
  fillText(document, i18n);

  const initialTab = page ? parseTabHash(location.hash) : undefined;
  // A restore that changes the language reloads the page; its report rides in the history entry.
  const carried = v.safeParse(RestoreReportSchema, history.state);
  history.replaceState(null, "");
  let restoring: RestoreReport | undefined;
  const optionsUrl = extensionUrl(OPTIONS_PAGE);
  const form = await mountSettingsForm(document.body, {
    i18n,
    logger,
    settings,
    lists,
    uiState,
    context,
    layout: page ? "tabs" : "list",
    locales: Object.keys(catalogs),
    header: {
      version,
      iconUrl: extensionUrl(ICONS[context]),
      ...(notice === undefined ? {} : { notice }),
    },
    ...(initialTab === undefined ? {} : { initialTab }),
    // A file chooser can close the toolbar popup before the file arrives, so backup is page only
    ...(page
      ? {
        backup: {
          files: createFileTransfer(document.body),
          clock,
          ...(carried.success ? { restored: carried.output } : {}),
          onRestoring: (report) => {
            restoring = report;
          },
        },
        store,
        goBack: createGoBack({
          tabs: browserTabs,
          session,
          onChanged: onSessionChanged,
          window,
        }),
        onTabChange: (id) => {
          history.replaceState(null, "", tabHash(id));
        },
      }
      : {
        allSettingsUrl: optionsUrl,
        openSettings: (id) => void openSettings(uiState, session, id, optionsUrl),
        progress: tabProgress(connectActiveTab),
      }),
  });

  void release?.record();

  // The page's own copy follows a new language on the next load; reload now.
  settings.subscribe((value) => {
    if (parseSettings(value).locale !== setting) {
      history.replaceState(restoring ?? null, "");
      location.reload();
    }
  });

  // A game, developer or publisher ignored or restored on a store page shows up here at once,
  // as does a tab the popup asks for.
  onLocalChanged((changes) => {
    if (touchesIgnoreLists(changes)) {
      void form.refreshAllowList();
    }
    const asked = page ? decodeTabRequest(changes[UI_STATE_KEY]?.newValue) : undefined;
    if (asked !== undefined) {
      form.selectTab(asked);
    }
  });
  if (page) {
    addEventListener("hashchange", () => {
      const id = parseTabHash(location.hash);
      if (id !== undefined) {
        form.selectTab(id);
      }
    });
  }
}

void main();
