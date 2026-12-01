import { DAY_MS, HOUR_MS, type KindTtl } from "../kinds/kind-ttl";
import { KINDS } from "../kinds/registry";
import type { KindVerdicts } from "../kinds/verdicts";
import type { UnknownReason, Verdict } from "../types";

export { DAY_MS };

/**
 * How long a stored unknown verdict (`gated`, `missing`, `malformed`) stays fresh. `unrequested`
 * never expires on its own: the entry's other kinds decide, and a request that needs the section
 * is a cache miss (`coversSections`).
 */
export const UNKNOWN_TTL_MS = 6 * HOUR_MS;
/**
 * How long an `error` or `rate-limited` verdict is remembered in page memory, which keeps a rescan
 * from asking again at once. Shorter than `RETRY_DELAY_MS`: a retry round finds it expired.
 */
export const TRANSIENT_TTL_MS = 60_000;

/**
 * The unknown reasons that are written to storage. `error`, `rate-limited` and `over-budget` say
 * nothing about the app, so they live in page memory only.
 */
export const STORED_REASONS = ["gated", "missing", "malformed", "unrequested"] as const;

export type StoredReason = (typeof STORED_REASONS)[number];

const STORED: ReadonlySet<UnknownReason> = new Set(STORED_REASONS);

export function isStoredReason(reason: UnknownReason): reason is StoredReason {
  return STORED.has(reason);
}

/**
 * The unknown reasons a retry round in this page view may answer. A spent budget of app pages
 * stays spent until the next page view.
 */
const TRANSIENT: ReadonlySet<UnknownReason> = new Set(["error", "rate-limited"]);

function isUnrequested(verdict: Verdict): boolean {
  return verdict.state === "unknown" && verdict.reason === "unrequested";
}

/**
 * Whether the lookup failed or waited: each kind is unknown for a reason that is not stored, or
 * disclosed, and one is unknown. Both sit side by side only on a demo whose full game failed. A
 * kind whose section was not asked for counts for neither.
 */
export function isTransient(verdicts: KindVerdicts): boolean {
  let transient = false;
  for (const kind of KINDS) {
    const verdict = verdicts[kind.id];
    if (verdict.state === "unknown" && TRANSIENT.has(verdict.reason)) {
      transient = true;
    } else if (verdict.state !== "disclosed" && !isUnrequested(verdict)) {
      return false;
    }
  }
  return transient;
}

/**
 * The unknown reasons of a lookup that failed: the request or its answer broke (`error`,
 * `malformed`), or a breaker or the page's budget held it back. `gated`, `missing` and
 * `unrequested` are answers Steam gave.
 */
const FAILED_REASONS = [
  "error",
  "rate-limited",
  "over-budget",
  "malformed",
] as const satisfies readonly UnknownReason[];

const FAILED: ReadonlySet<UnknownReason> = new Set(FAILED_REASONS);

/** Whether the lookup of this kind failed (`FAILED_REASONS`). */
export function isFailed(verdict: Verdict): boolean {
  return verdict.state === "unknown" && FAILED.has(verdict.reason);
}

/** Whether the lookup of some kind failed (`isFailed`). */
export function hasFailed(verdicts: KindVerdicts): boolean {
  return KINDS.some((kind) => isFailed(verdicts[kind.id]));
}

/** Whether the lookup of some kind failed and no lookup or retry round will answer it again. */
export function failedForGood(verdicts: KindVerdicts, pending: boolean): boolean {
  return !pending && hasFailed(verdicts);
}

/** How long one verdict stays fresh, given the TTLs of its kind. */
export function ttlMs(ttl: KindTtl, verdict: Verdict): number {
  switch (verdict.state) {
    case "disclosed":
      return ttl.disclosed;
    case "not-disclosed":
      return ttl.notDisclosed;
    case "unknown":
      if (isUnrequested(verdict)) {
        return Number.POSITIVE_INFINITY;
      }
      return isStoredReason(verdict.reason) ? UNKNOWN_TTL_MS : TRANSIENT_TTL_MS;
    default:
      return verdict satisfies never;
  }
}

/**
 * An app's verdicts expire when the first kind's TTL runs out, at exactly that TTL.
 * A fetch time in the future is stale, so a wrong clock cannot pin a verdict.
 */
export function isFresh(verdicts: KindVerdicts, time: number, now: number): boolean {
  const age = now - time;
  if (age < 0) {
    return false;
  }
  for (const kind of KINDS) {
    if (age >= ttlMs(kind.ttl, verdicts[kind.id])) {
      return false;
    }
  }
  return true;
}
