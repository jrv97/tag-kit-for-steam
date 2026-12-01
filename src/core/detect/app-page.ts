import { steamLanguage } from "../i18n/locale";
import type { KindId } from "../kinds/id";
import { KINDS } from "../kinds/registry";
import {
  isKindVerdicts,
  type KindVerdict,
  type KindVerdicts,
  UNKNOWN_KINDS,
} from "../kinds/verdicts";
import type { Detector, Http, HttpResult, HttpWithheld } from "../ports";
import { appIdFromHref } from "../scan/appid";
import { type AppId, UNKNOWN } from "../types";
import { trimNotes } from "./notes";

// Detection from the English app page (ADR 0001, the fallback when GetItems cannot answer). Rules
// from rq6: S7 for the redirects and the duplicated block ID, S2 for the age gate.

export const APP_PAGE_ORIGIN = "https://store.steampowered.com";

const NAME_SELECTOR = "#appHubAppName";
const HTTP_OK = 200;
const HTTP_TOO_MANY_REQUESTS = 429;

/**
 * The verdicts of the English app page of `id`, read at `finalUrl` after redirects. Each kind is
 * unknown `gated` at a gate, another app's page or a page with no app name; unread ones `missing`.
 */
export function parseAppPage(doc: Document, finalUrl: string, id: AppId): KindVerdicts {
  // Steam redirects some app pages, a demo's for one, to another app's page.
  if (appIdFromHref(finalUrl, finalUrl) !== id) {
    return UNKNOWN_KINDS.gated;
  }
  const name = trimNotes(doc.querySelector(NAME_SELECTOR)?.textContent ?? "");
  if (name === "") {
    return UNKNOWN_KINDS.gated;
  }
  const verdicts: Partial<Record<KindId, KindVerdict>> = {};
  for (const kind of KINDS) {
    verdicts[kind.id] = kind.fromAppPage?.(doc, name) ?? UNKNOWN.missing;
  }
  return isKindVerdicts(verdicts) ? verdicts : UNKNOWN_KINDS.error;
}

/**
 * The verdicts of the app page the user is on, with no request. It answers only when the page is
 * English, because the notes of a localized page would be labelled as English; otherwise undefined.
 */
export function parseLiveAppPage(
  doc: Document,
  pageUrl: string,
  id: AppId,
): KindVerdicts | undefined {
  return steamLanguage(doc.documentElement.lang) === "english"
    ? parseAppPage(doc, pageUrl, id)
    : undefined;
}

function appPageUrl(id: AppId): string {
  return `${APP_PAGE_ORIGIN}/app/${id}/?l=english`;
}

function verdictsOf(result: HttpResult, id: AppId, parser: DOMParser): KindVerdicts {
  switch (result.kind) {
    case "response":
      if (result.status === HTTP_TOO_MANY_REQUESTS) {
        return UNKNOWN_KINDS["rate-limited"];
      }
      return result.status === HTTP_OK
        ? parseAppPage(parser.parseFromString(result.body, "text/html"), result.url, id)
        : UNKNOWN_KINDS.error;
    case "failed":
      return UNKNOWN_KINDS.error;
    case "withheld":
      return withheldVerdicts(result);
  }
}

/** The verdicts of an app page request that was never sent. */
export function withheldVerdicts(result: HttpWithheld): KindVerdicts {
  return UNKNOWN_KINDS[result.by === "budget" ? "over-budget" : "rate-limited"];
}

/** The app page the visitor has open: its verdicts are in the document, so no request is needed. */
export interface OpenPage {
  readonly id: AppId;
  readonly verdicts: KindVerdicts;
}

/**
 * The HTML detector: one request per app, one after another, except for the open page, which it
 * reads from the document. Spacing, the per-page budget and the breaker come from the `Http` it is
 * given (budgeting and throttling decorators). The sink hears each app once read.
 */
export function createAppPageDetector(http: Http, open?: OpenPage): Detector {
  const parser = new DOMParser();
  return {
    async detect(ids, sink) {
      const verdicts = new Map<AppId, KindVerdicts>();
      for (const id of new Set(ids)) {
        // Sequential on purpose: one request in flight (rule 13).
        const found = id === open?.id
          ? open.verdicts
          : verdictsOf(await http.get(appPageUrl(id)), id, parser);
        verdicts.set(id, found);
        sink?.(new Map([[id, found]]));
      }
      return verdicts;
    },
  };
}
