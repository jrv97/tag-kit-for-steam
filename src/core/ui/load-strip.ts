import { type Delay, timeout } from "../dom";
import { intlLocale } from "../i18n/intl";
import type { MessageCatalog } from "../ports";
import type { LoadProgress, ProgressSource } from "../progress";
import { createElement, quietButton } from "./element";

/** The strip's six states, as its `data-tks-load` attribute names them. */
type StripState = "loading" | "paused" | "done" | "empty" | "none" | "off";

/** What one draw shows. */
interface StripView {
  readonly state: StripState;
  readonly message: string;
  /** The countdown inside the message, drawn in bold; empty when there is none. */
  readonly seconds: string;
  readonly count: string;
  readonly answered: number;
  readonly total: number;
  /** Whether the Check again button takes the count's place. */
  readonly recheck: boolean;
}

export interface LoadStripOptions {
  /** The ID prefix of the form, so the bar can name its line. */
  readonly idPrefix: string;
  /** Milliseconds since the Unix epoch; `Date.now` by default. */
  readonly now?: () => number;
  /** Waits before the next draw; `setTimeout` by default. */
  readonly delay?: Delay;
}

export interface LoadStrip {
  readonly element: HTMLElement;
  /** Follows the power switch: while it is off the strip says so, whatever progress it hears. */
  power(on: boolean): void;
  /** Stops listening and cancels the next draw. */
  stop(): void;
}

const STATE_ATTRIBUTE = "data-tks-load";
/** Fills the bar to its share, from 0 to 1. */
const SHARE_PROPERTY = "--tks-load-share";
const MS_PER_SECOND = 1000;

/** The parts of a view with nothing to count. */
const NOTHING = { seconds: "", count: "", answered: 0, total: 0, recheck: false } as const;

/** The view of a progress at `now`; undefined progress is a tab with no store page. */
function viewOf(
  i18n: MessageCatalog,
  numbers: Intl.NumberFormat,
  progress: LoadProgress | undefined,
  now: number,
): StripView {
  if (progress === undefined) {
    const message = i18n.t("options_progress_no_page");
    return { ...NOTHING, state: "none", message };
  }
  const { total, answered, unknown, failed, pausedUntil } = progress;
  if (total === 0) {
    const message = i18n.t("options_progress_no_games");
    return { ...NOTHING, state: "empty", message };
  }
  const counts = { answered: numbers.format(answered), total: numbers.format(total) };
  const base = { seconds: "", answered, total, recheck: false };
  if (answered < total && pausedUntil !== undefined && pausedUntil > now) {
    const left = numbers.format(Math.ceil((pausedUntil - now) / MS_PER_SECOND));
    const seconds = i18n.t("options_progress_seconds", { seconds: left });
    const message = i18n.t("options_progress_paused", { time: seconds });
    const count = i18n.t("options_progress_count", counts);
    return { ...base, state: "paused", message, seconds, count };
  }
  if (answered < total) {
    const message = i18n.t("options_progress_loading");
    const count = i18n.plural("options_progress_loading_count", total, counts);
    return { ...base, state: "loading", message, count };
  }
  const loaded = total - unknown;
  let message = i18n.plural("options_progress_done", loaded);
  if (failed > 0) {
    message = i18n.plural("options_progress_done_failed", loaded, {
      failed: numbers.format(failed),
    });
  } else if (unknown > 0) {
    message = i18n.plural("options_progress_done_unknown", loaded, {
      unknown: numbers.format(unknown),
    });
  }
  const count = i18n.t("options_progress_count", { ...counts, answered: counts.total });
  return { ...base, state: "done", message, count, recheck: failed > 0 };
}

/**
 * The load strip of the popup and the userscript dialog: a status line over a bar, drawn at most
 * once a second, and each second while Steam's pause counts down. Once every game answered and
 * some lookups failed, Check again takes the count's place; it asks once per progress heard.
 */
export function createLoadStrip(
  doc: Document,
  i18n: MessageCatalog,
  source: ProgressSource,
  options: LoadStripOptions,
): LoadStrip {
  const now = options.now ?? (() => Date.now());
  const delay = options.delay ?? timeout;
  const numbers = new Intl.NumberFormat(intlLocale(i18n.locale));

  const element = createElement(doc, "div", "tks-load");
  const line = createElement(doc, "div", "tks-load-line");
  const status = createElement(doc, "p", "tks-load-status");
  status.id = `${options.idPrefix}load-status`;
  status.setAttribute("role", "status");
  const message = createElement(doc, "span", "tks-load-message");
  message.id = `${options.idPrefix}load-message`;
  const count = createElement(doc, "span", "tks-load-count");
  status.append(message, count);
  const recheck = quietButton(doc, i18n.t("options_progress_recheck"));
  recheck.classList.add("tks-load-recheck");
  recheck.setAttribute("aria-describedby", status.id);
  recheck.hidden = true;
  /** A press went out and no progress came back since. */
  let asked = false;
  const onRecheck = (): void => {
    if (!asked) {
      asked = true;
      source.recheck();
    }
  };
  recheck.addEventListener("click", onRecheck);
  line.append(status, recheck);
  const bar = createElement(doc, "div", "tks-load-bar");
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", String(0));
  bar.setAttribute("aria-labelledby", message.id);
  // Takes focus from Check again when the button hides; it is no live region
  bar.tabIndex = -1;
  bar.append(createElement(doc, "div", "tks-load-fill"));
  element.append(line, bar);

  /** Nothing heard yet: the strip keeps its height and shows no state. */
  let latest: { readonly progress: LoadProgress | undefined; } | undefined;
  let on = true;
  let drawnAt = Number.NEGATIVE_INFINITY;
  let cancelDraw: (() => void) | undefined;

  function draw(): void {
    cancelDraw = undefined;
    if (on && latest === undefined) {
      return;
    }
    drawnAt = now();
    const view: StripView = on && latest !== undefined
      ? viewOf(i18n, numbers, latest.progress, drawnAt)
      : { ...NOTHING, state: "off", message: i18n.t("options_progress_off") };
    element.setAttribute(STATE_ATTRIBUTE, view.state);
    // The countdown sits inside the message; bold it where the message holds it.
    const at = view.seconds === "" ? -1 : view.message.indexOf(view.seconds);
    if (at < 0) {
      message.replaceChildren(view.message);
    } else {
      message.replaceChildren(
        view.message.slice(0, at),
        createElement(doc, "strong", "", view.seconds),
        view.message.slice(at + view.seconds.length),
      );
    }
    count.textContent = view.count;
    count.hidden = view.recheck;
    if (!view.recheck && recheck.matches(":focus")) {
      bar.focus();
    }
    recheck.hidden = !view.recheck;
    const max = Math.max(view.total, 1);
    bar.setAttribute("aria-valuemax", String(max));
    bar.setAttribute("aria-valuenow", String(view.state === "done" ? max : view.answered));
    const share = view.state === "done" ? 1 : view.answered / max;
    element.style.setProperty(SHARE_PROPERTY, String(share));
    if (view.state === "paused") {
      cancelDraw = delay(draw, MS_PER_SECOND);
    }
  }

  function update(progress: LoadProgress | undefined): void {
    latest = { progress };
    asked = false;
    if (cancelDraw === undefined) {
      const wait = drawnAt + MS_PER_SECOND - now();
      if (wait > 0) {
        cancelDraw = delay(draw, wait);
      } else {
        draw();
      }
    }
  }

  const unsubscribe = source.subscribe(update);
  return {
    element,
    power(value) {
      if (value !== on) {
        on = value;
        cancelDraw?.();
        draw();
      }
    },
    stop() {
      unsubscribe();
      recheck.removeEventListener("click", onRecheck);
      cancelDraw?.();
      cancelDraw = undefined;
    },
  };
}
