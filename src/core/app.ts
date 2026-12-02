import { type AppPage, startAppPage } from "./app-page";
import { cachedDetector, forgetQuietly } from "./cache/cached-detector";
import { maintainCache } from "./cache/maintenance";
import { createVerdictCache } from "./cache/verdict-cache";
import { createAppPageDetector, type OpenPage, parseLiveAppPage } from "./detect/app-page";
import { API_BREAKER_KEY, type Breaker, createBreaker, HTML_BREAKER_KEY } from "./detect/breaker";
import { createBudgetedHttp } from "./detect/budget";
import { createChainDetector } from "./detect/chain";
import { createDedupingDetector } from "./detect/dedupe";
import { createFullGameDetector } from "./detect/full-game";
import { createGetItemsDetector } from "./detect/getitems";
import { createThrottledHttp } from "./detect/throttle";
import { animationFrame, framePhases, timeout } from "./dom";
import type { Catalogs } from "./i18n/catalog";
import {
  DEFAULT_STEAM_LANGUAGE,
  type LocaleContext,
  resolveLocale,
  type SteamLanguage,
  steamLanguage,
} from "./i18n/locale";
import { createI18n } from "./i18n/t";
import { createIgnoreLists, isIgnored, loadIgnored, refreshIgnored } from "./ignored";
import { taggedView } from "./kinds/facets";
import {
  type ChipWords,
  effectiveSettings,
  type KindSettings,
  taggedFacets,
} from "./kinds/kind-settings";
import { kindsInOrder } from "./kinds/order";
import { KINDS } from "./kinds/registry";
import { coversSections, requestSections, type Section } from "./kinds/sections";
import { sameList } from "./lists";
import { type ConsoleSink, createLogger, type Logger } from "./log";
import type {
  Clock,
  Http,
  HttpWithheld,
  KeyValueStore,
  MessageCatalog,
  SettingsSource,
  Unsubscribe,
} from "./ports";
import {
  createLoadProgress,
  type PageLoadProgress,
  type PageProgress,
  type Recheck,
} from "./progress";
import { appIdFromHref } from "./scan/appid";
import { createScanner } from "./scan/scanner";
import { createSerial } from "./serial";
import { readSettingsOrDefault } from "./settings/read";
import { parseSettings, type Settings } from "./settings/settings";
import { createBadgeRenderer } from "./ui/badge";
import { createCapsuleUi } from "./ui/capsules";
import { createHiddenNotice } from "./ui/hidden-notice";
import { createHoverCard } from "./ui/hover-card";
import { applyKindSettings, clearKindSettings } from "./ui/kind-attributes";
import { createHostKindsRenderer } from "./ui/list-filter";
import { createPackageSummary } from "./ui/package-summary";

/** What a composition root hands to core: the ports, already built for its platform. */
export interface AppDeps {
  readonly document: Document;
  /** Plain HTTP (`createFetchHttp`); `start` throttles it per host. */
  readonly http: Http;
  readonly store: KeyValueStore;
  readonly settings: SettingsSource;
  readonly clock: Clock;
  readonly console: ConsoleSink;
  /** `navigator.language`, which the `auto` locale follows off store pages. */
  readonly browserLang?: string;
  /**
   * The catalogs this bundle carries. A root hands in its own, so no bundle carries the messages
   * of another surface, much as `addPageStyles` keeps the CSS text out of the extension's bundle.
   */
  readonly catalogs: Catalogs;
  /**
   * Puts the store page stylesheet (`TOKENS_CSS` and `PAGE_CSS`) on the page: `adoptPageStyles`,
   * or nothing where the platform loads it itself, as the extension's manifest `content.css` does.
   * A platform hook rather than a default, so that bundle carries no copy of the CSS text.
   */
  readonly addPageStyles: (doc: Document) => void;
}

/**
 * The app on one store page. `progress` tells the popup and the userscript dialog how far its tags
 * loaded; `recheck` asks again about failed lookups once the GetItems pause ends. While the power
 * switch is off the page runs nothing, and these calls do nothing.
 */
export interface App extends PageProgress {
  /**
   * Reads the ignore lists again after a change elsewhere, such as the settings page, and draws
   * again what they decide. The platform calls it on a storage change; core calls it on a bfcache
   * `pageshow`.
   */
  reloadIgnored(): void;
  /** Stops for good: scanning, listening and lookups end, and what was drawn comes off the page. */
  stop(): void;
}

/** What a run takes from the app around it, which lives as long as the page. */
interface RunContext {
  readonly deps: AppDeps;
  readonly i18n: MessageCatalog;
  readonly logger: Logger;
  readonly progress: PageLoadProgress;
  readonly settings: () => Settings;
  /** Cache upkeep and the page stylesheet, once per page, before the first run. */
  readonly prepare: () => Promise<void>;
}

/** One stretch of the power switch turned on: the page's scanning, lookups and drawing. */
interface Run {
  /** Draws again what a settings change decides, from the settings it last drew and `after`. */
  apply(after: Settings): void;
  reloadIgnored(): void;
  recheck(): void;
  /**
   * Sends the requests held since `pagehide`, then scans the page and reads the ignore lists again
   * after a bfcache `pageshow`.
   */
  resume(): void;
  /** When GetItems requests go out again, while Steam's limit holds them. */
  pausedUntil(): number | undefined;
  /** Ends the run and takes off the page everything it drew. */
  stop(): void;
}

/**
 * The detector stack (hand-overs of steps 7 and 8): a demo's full game outside, asked through the
 * stack below it; the verdict cache, so cache hits never touch the network; in-flight dedupe; then
 * the chain of GetItems and, for what it leaves unknown, the English app page within a per-page
 * budget. Each host has its own throttle and breaker. `sections` names what GetItems asks for
 * and what a cached entry must hold.
 */
function createDetector(
  deps: AppDeps,
  logger: Logger,
  language: SteamLanguage,
  open: OpenPage | undefined,
  sections: () => readonly Section[],
) {
  const { http, store, clock } = deps;
  const breakerFor = (key: string) => createBreaker({ store, clock, logger, key });
  const throttled = (breaker: Breaker) => createThrottledHttp({ http, clock, breaker });
  const apiBreaker = breakerFor(API_BREAKER_KEY);
  const getItems = createGetItemsDetector({ http: throttled(apiBreaker), language, sections });
  const appPage = createAppPageDetector(
    createBudgetedHttp(throttled(breakerFor(HTML_BREAKER_KEY))),
    open,
  );
  const chain = createDedupingDetector(createChainDetector([getItems, appPage], logger), logger);
  const cache = createVerdictCache(store, clock);
  const cached = cachedDetector(chain, cache, logger, sections);
  return { getItems, detector: createFullGameDetector(cached, logger), apiBreaker, cache };
}

/** Whether some kind's setting, as it takes effect, differs between two settings. */
function changed(
  before: Settings,
  after: Settings,
  pick: (settings: KindSettings) => boolean,
): boolean {
  return KINDS.some((kind) =>
    pick(effectiveSettings(before.kinds[kind.id])) !== pick(effectiveSettings(after.kinds[kind.id]))
  );
}

/** The result of a request a run still had queued when it ended. */
const STOPPED: HttpWithheld = { kind: "withheld", by: "stopped" };

const SHOWS_BADGE = (settings: KindSettings): boolean => settings.badge;
const SHOWS_BANNER = (settings: KindSettings): boolean => settings.banner;

/** Whether some kind tags other values in `after` than in `before`. */
function facetsChanged(before: Settings, after: Settings): boolean {
  return KINDS.some((kind) =>
    String(taggedFacets(before.kinds[kind.id].tagged))
      !== String(taggedFacets(after.kinds[kind.id].tagged))
  );
}

/** Every kind's chip text as one string, which changes when one of them does. */
function chipTexts({ kinds }: Settings): string {
  return JSON.stringify(KINDS.map(({ id }) => [kinds[id].chip, kinds[id].chipCompact]));
}

/** The sections `after` asks for that `before` did not, as when a kind that reads one turns on. */
function addedSections(before: Settings, after: Settings): readonly Section[] {
  const had = requestSections(before.kinds);
  return requestSections(after.kinds).filter((section) => !had.includes(section));
}

/**
 * Starts Tag Kit for Steam on one store page: settings, locale and logger, then a run while the
 * power switch is on. Off ends the run and takes what it drew off the page; on starts a fresh run.
 * Switch changes run one at a time and each reads the latest settings, so quick flips converge.
 */
export async function start(deps: AppDeps): Promise<App> {
  const { document: doc } = deps;
  // Subscribed before the first read, so a change that lands during it is not lost
  const early: unknown[] = [];
  let hear = (value: unknown): void => {
    early.push(value);
  };
  const unsubscribe: Unsubscribe = deps.settings.subscribe((value) => {
    hear(value);
  });
  const read = await readSettingsOrDefault(deps.settings);
  let settings = early.length === 0 ? read.settings : parseSettings(early.at(-1));
  const { browserLang } = deps;
  const pageLang = doc.documentElement.lang;
  const localeContext: LocaleContext = browserLang === undefined
    ? { setting: settings.locale, pageLang }
    : { setting: settings.locale, pageLang, browserLang };
  const locale = resolveLocale(localeContext, new Set(Object.keys(deps.catalogs)));
  const i18n = createI18n(deps.catalogs, locale);
  const logger = createLogger(i18n, deps.console, settings.debug);
  if (read.failure !== undefined) {
    logger.error(read.failure.problem);
  }

  let run: Run | undefined;
  let stopped = false;
  let prepared: Promise<void> | undefined;
  const progress = createLoadProgress(() => run?.pausedUntil());
  const context: RunContext = {
    deps,
    i18n,
    logger,
    progress,
    settings: () => settings,
    prepare: () => {
      if (prepared === undefined) {
        deps.addPageStyles(doc);
        prepared = maintainCache(deps.store, deps.clock).then(
          () => undefined,
          (problem: unknown) => {
            logger.error(problem);
          },
        );
      }
      return prepared;
    },
  };

  /** Ends the run and empties the progress record, forgetting the run before a part can throw. */
  function end(): void {
    const ending = run;
    if (ending !== undefined) {
      run = undefined;
      progress.clear();
      ending.stop();
    }
  }

  const turns = createSerial();
  /** Starts or ends the run to match the switch, after the turns queued before it. */
  function follow(): Promise<void> {
    return turns(async () => {
      const on = settings.enabled && !stopped;
      if (on) {
        // A run that outlived an off and an on still draws from the settings before them
        run ??= await startRun(context);
        run.apply(settings);
      } else {
        end();
      }
    }).catch((problem: unknown) => {
      logger.error(problem);
    });
  }

  function onSettings(value: unknown): void {
    const before = settings;
    settings = parseSettings(value);
    if (settings.enabled === before.enabled) {
      run?.apply(settings);
    } else {
      void follow();
    }
  }
  hear = onSettings;

  // A page back from the bfcache may have missed a change while it slept, which the read tells.
  // Its run waits for the read, so a switch turned off elsewhere ends it before any lookup.
  const view = doc.defaultView;
  function onPageShow(event: PageTransitionEvent): void {
    if (!event.persisted) {
      return;
    }
    const slept = run;
    void deps.settings.read().catch((problem: unknown) => {
      logger.error(problem);
    }).then(follow).then(() => {
      if (run === slept) {
        run?.resume();
      }
    });
  }
  view?.addEventListener("pageshow", onPageShow);

  await follow();
  return {
    progress,
    reloadIgnored() {
      run?.reloadIgnored();
    },
    recheck() {
      run?.recheck();
    },
    stop() {
      stopped = true;
      unsubscribe();
      view?.removeEventListener("pageshow", onPageShow);
      end();
      // A run still starting ends once it has
      void follow();
    },
  };
}

/**
 * One run on the page: the detectors, the ignore lists, the scanner with its renderers, the notice
 * and the app page. `apply` redraws a settings change at once, and asks again, once, for a section
 * that a kind turned on reads and the answers on screen lack.
 */
async function startRun(context: RunContext): Promise<Run> {
  const { deps, i18n, logger, progress, settings } = context;
  const { document: doc, store, clock } = deps;
  const root = doc.documentElement;

  await context.prepare();

  const language = steamLanguage(root.lang) ?? DEFAULT_STEAM_LANGUAGE;
  let stopped = false;
  const send = (url: string) => (stopped ? Promise.resolve(STOPPED) : deps.http.get(url));
  // From `pagehide` to `resume` or `stop`, so a timer due in the bfcache waits for the settings
  let asleep: Promise<void> | undefined;
  let wake = (): void => undefined;
  function sleep(): void {
    asleep ??= new Promise((resolve) => {
      wake = () => {
        asleep = undefined;
        resolve();
      };
    });
  }
  // Under each throttle, so a request still queued when the run ends is never sent
  const http: Http = {
    get: (url) => (asleep === undefined ? send(url) : asleep.then(() => send(url))),
  };
  const pageId = appIdFromHref(doc.URL, doc.URL);
  // An English app page holds its own verdicts, so nothing fetches the page that is open.
  const live = pageId === undefined ? undefined : parseLiveAppPage(doc, doc.URL, pageId);
  const open = pageId === undefined || live === undefined
    ? undefined
    : { id: pageId, verdicts: live };
  const detectors = createDetector(
    { ...deps, http },
    logger,
    language,
    open,
    () => requestSections(settings().kinds),
  );
  const lists = createIgnoreLists(store, clock);
  const ignored = await loadIgnored(lists, logger);

  let drawnFrom = settings();
  applyKindSettings(root, drawnFrom.kinds);

  const card = createHoverCard(doc, i18n);
  const order = () => kindsInOrder(settings().order);
  // A new object only when a chip text changed, which tells the chips to draw again
  let words: ChipWords = drawnFrom.kinds;
  // One read-then-write pass per frame, so the chips' fit check reads before the draws write
  const frame = framePhases(animationFrame(doc), (problem) => {
    logger.error(problem);
  });
  const capsules = createCapsuleUi({
    document: doc,
    detector: detectors.detector,
    renderers: [
      createHostKindsRenderer(),
      createBadgeRenderer(doc, i18n, card, { order, words: () => words, frame }),
      createPackageSummary(doc, i18n, order),
    ],
    frame,
    isAllowed: (id, forKind, related) => isIgnored(ignored, id, forKind, related),
    isBadged: (forKind) => effectiveSettings(settings().kinds[forKind]).badge,
    tagged: (verdicts) => taggedView(verdicts, settings().kinds),
    progress,
    logger,
  });
  const scanner = createScanner({ document: doc, renderer: capsules });
  const notice = createHiddenNotice({ document: doc, i18n });

  /** Rechecks waiting out the GetItems pause, and the cancel of the one timer for all of them. */
  const held: Recheck[] = [];
  let cancelHeld: (() => void) | undefined;
  /** Looks the held rechecks up once the pause ends. A pause that grew meanwhile waits again. */
  function lookUpUnpaused(): void {
    cancelHeld = undefined;
    const until = detectors.apiBreaker.pausedUntil();
    if (until !== undefined) {
      cancelHeld = timeout(lookUpUnpaused, until - clock.now());
      return;
    }
    for (const each of held.splice(0)) {
      each.lookUp();
    }
  }

  let appPage: AppPage | undefined;
  if (pageId !== undefined) {
    appPage = startAppPage(doc, pageId, i18n, {
      language,
      detectors,
      live,
      ignored,
      lists,
      settings,
      words: () => words,
      onAllowChange: (id) => {
        capsules.refresh(id === undefined ? undefined : new Set([id]));
        // Queued after any reload in flight, so the last read sees this write
        reloadIgnored();
      },
      card,
      logger,
      progress,
    });
  }

  // One reload at a time: a read can take more than one store call, so overlaps could land late
  const reloads = createSerial();
  // A reload that waits to start reads the newest lists anyway, so a second one adds nothing
  let waiting = false;
  function reloadIgnored(): void {
    if (waiting) {
      return;
    }
    waiting = true;
    void reloads(async () => {
      waiting = false;
      if (await refreshIgnored(ignored, lists, logger) && !stopped) {
        capsules.refresh();
        appPage?.render();
      }
    }).catch((problem: unknown) => {
      logger.error(problem);
    });
  }
  // Last, so a part that throws above leaves no scanner running that nothing can stop
  scanner.start();
  notice.start();
  doc.defaultView?.addEventListener("pagehide", sleep);
  return {
    reloadIgnored,
    resume() {
      wake();
      scanner.start();
      reloadIgnored();
    },
    pausedUntil: () => detectors.apiBreaker.pausedUntil(),
    apply(after) {
      const before = drawnFrom;
      if (after === before) {
        return;
      }
      drawnFrom = after;
      applyKindSettings(root, after.kinds);
      if (chipTexts(before) !== chipTexts(after)) {
        words = after.kinds;
      }
      // Chosen values, the order and the chip text decide what chips show: each draws again
      const badges = changed(before, after, SHOWS_BADGE) || facetsChanged(before, after)
        || !sameList(before.order, after.order) || words === after.kinds;
      if (badges) {
        capsules.refresh();
      }
      if (badges || changed(before, after, SHOWS_BANNER)) {
        appPage?.render();
      }
      const added = addedSections(before, after);
      if (added.length > 0) {
        capsules.redetect((verdicts) => !coversSections(verdicts.sections, added));
        appPage?.redetect();
      }
    },
    recheck() {
      const due = [capsules.recheck(), appPage?.recheck()].filter((each) => each !== undefined);
      progress.recheck(due.flatMap((each) => each.games));
      if (due.length > 0) {
        void forgetQuietly(detectors.cache, due.flatMap((each) => each.forget), logger).then(() => {
          if (stopped) {
            return;
          }
          held.push(...due);
          if (cancelHeld === undefined) {
            lookUpUnpaused();
          }
        });
      }
    },
    stop() {
      stopped = true;
      doc.defaultView?.removeEventListener("pagehide", sleep);
      wake();
      cancelHeld?.();
      held.length = 0;
      scanner.stop();
      capsules.stop();
      notice.stop();
      card.stop();
      appPage?.stop();
      clearKindSettings(root);
    },
  };
}
