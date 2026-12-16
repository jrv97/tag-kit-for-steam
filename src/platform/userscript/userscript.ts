import { type App, start } from "../../core/app";
import { createFetchHttp, type Fetch } from "../../core/http";
import { readSettingsI18n, type SettingsI18n } from "../../core/i18n/settings-i18n";
import { createIgnoreLists } from "../../core/ignored";
import { type ConsoleSink, createLogger } from "../../core/log";
import { followProgress } from "../../core/progress";
import { createSettingsSource } from "../../core/settings/settings-source";
import { IGNORE_LIST_KEYS } from "../../core/storage-keys";
import type { SettingsLayout } from "../../core/ui/settings-form";
import { adoptPageStyles, PAGE_CSS, TOKENS_CSS } from "../../core/ui/styles";
import { createUiState } from "../../core/ui/ui-state";
import { createGmStore, createRemoteSettings, type GmStorage, type WatchValue } from "./gm-storage";
import { CATALOGS } from "./main.catalogs.gen";
import { openSettingsDialog } from "./settings-dialog";

/** What the userscript manager gives the script; `main.ts` builds it from the `GM` globals. */
export interface UserscriptEnv {
  readonly document: Document;
  readonly storage: GmStorage;
  readonly fetch: Fetch;
  readonly console: ConsoleSink;
  readonly browserLang?: string;
  /** `GM_addStyle`; absent, CSS goes in through core's own `style` fallback. */
  readonly addStyle: ((css: string) => unknown) | undefined;
  /** `GM_addValueChangeListener`; absent, other tabs' changes wait for a reload. */
  readonly watchValue: WatchValue | undefined;
  /** `GM.registerMenuCommand`; absent, the settings dialog has no way to open. */
  readonly registerMenuCommand: ((caption: string, run: () => void) => void) | undefined;
}

/**
 * Wires the ports over the manager's APIs, registers the menu commands and starts the app.
 * A failure is logged and ends the script quietly: it never breaks the store page.
 */
export async function startUserscript(env: UserscriptEnv): Promise<App | undefined> {
  const { document: doc, addStyle, browserLang } = env;
  const store = createGmStore(env.storage);
  const remote = createRemoteSettings(env.watchValue);
  const settings = createSettingsSource(store, remote);
  const clock = { now: () => Date.now() };
  // The menu caption and the dialog follow a language change; `start()` resolves its own once.
  const currentI18n = (): Promise<SettingsI18n> => {
    const pageLang = doc.documentElement.lang;
    const context = browserLang === undefined ? { pageLang } : { pageLang, browserLang };
    return readSettingsI18n(settings, CATALOGS, context);
  };
  // A failed read on load is left to `start()`, which logs its own read of the same settings.
  const { i18n } = await currentI18n();
  const logger = createLogger(i18n, env.console, false);

  // The page stylesheet goes in through GM_addStyle; core's own adoption is the fallback
  const addPageStyles = (page: Document): void => {
    try {
      if (addStyle === undefined) {
        adoptPageStyles(page);
      } else {
        addStyle(TOKENS_CSS + PAGE_CSS);
      }
    } catch {
      adoptPageStyles(page);
    }
  };

  const started = (async () => {
    try {
      return await start({
        document: doc,
        http: createFetchHttp(env.fetch),
        store,
        settings,
        clock,
        console: env.console,
        catalogs: CATALOGS,
        addPageStyles,
        ...(browserLang === undefined ? {} : { browserLang }),
      });
    } catch (problem) {
      logger.error(problem);
      return undefined;
    }
  })();
  const progress = followProgress(started);

  // The manager's change listener carries list changes from any tab, this one included
  const reloadIgnored = (): void => {
    void started.then((app) => app?.reloadIgnored());
  };
  for (const key of IGNORE_LIST_KEYS) {
    env.watchValue?.(key, reloadIgnored);
  }

  const openDialog = async (layout: SettingsLayout): Promise<void> => {
    const current = await currentI18n();
    if (current.failure !== undefined) {
      logger.error(current.failure.problem);
    }
    await openSettingsDialog({
      document: doc,
      layout,
      i18n: current.i18n,
      logger,
      catalogs: CATALOGS,
      settings,
      lists: createIgnoreLists(store, clock),
      uiState: createUiState(store),
      store,
      clock,
      live: remote !== undefined,
      progress,
      // A manager without a change listener tells this page nothing, so read on close
      ...(env.watchValue === undefined ? { onClose: reloadIgnored } : {}),
    });
  };
  const addCommand = (caption: string, layout: SettingsLayout): void => {
    env.registerMenuCommand?.(caption, () => {
      openDialog(layout).catch((problem: unknown) => {
        logger.error(problem);
      });
    });
  };
  addCommand(i18n.t("userscript_menu_quick"), "list");
  addCommand(i18n.t("userscript_menu_settings"), "tabs");

  return started;
}
