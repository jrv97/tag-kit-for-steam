import { CREATOR_ROLES, type CreatorRole } from "./creator";
import { type AppId, toAppId } from "./types";

// Settings and the ignore list use layout `v2`, with one entry per tag kind, and so do the small
// records of the settings tab last shown and the release the popup last opened on. The verdict
// cache, its meta record and the breaker keep `v1`. `CACHE_SCHEMA` versions the cache; the
// breaker owns `v1:breaker`.

/**
 * Bump to discard every cached verdict on the next start (and only verdicts). Version 2 stores
 * one entry per tag kind in each verdict. Version 3 adds the base game of a DLC, which an older
 * entry lacks, so a DLC cached before would never learn its parent. Version 4 adds the developers
 * and publishers, which an older entry lacks for the same reason. Version 5 marks a demo, so a
 * demo cached before would not show its full game's tags until its entry expired. Version 6
 * records the GetItems sections an entry came with; an older entry has no record, which would read
 * as an answer without GetItems details that no section could change.
 */
export const CACHE_SCHEMA = 6;

const VERDICT_PREFIX = "v1:a:";

export const SETTINGS_KEY = "v2:settings";
export const ALLOW_KEY = "v2:allow";
/** The ignored developers and publishers, shaped like `v2:allow` and keyed by creator key. */
export const CREATOR_ALLOW_KEYS: Readonly<Record<CreatorRole, string>> = {
  developer: "v2:allow-developers",
  publisher: "v2:allow-publishers",
};
/** Every ignore list: the games and, per role, the creators. */
export const IGNORE_LIST_KEYS: readonly string[] = [
  ALLOW_KEY,
  ...CREATOR_ROLES.map((role) => CREATOR_ALLOW_KEYS[role]),
];
/** The settings tab last shown; interface state, not a setting, and left out of a backup. */
export const UI_STATE_KEY = "v2:ui";
/** The release the toolbar popup last opened on, a version string; left out of a backup too. */
export const RELEASE_KEY = "v2:release";
/** The store tab the settings page was opened from, in `storage.session` only. */
export const ORIGIN_KEY = "v2:origin";
export const META_KEY = "v1:meta";

/** The layout `v1` keys of settings and the ignore list; only the migration reads them. */
export const LEGACY_SETTINGS_KEY = "v1:settings";
export const LEGACY_ALLOW_KEY = "v1:allow";

export function verdictKey(id: AppId): string {
  return `${VERDICT_PREFIX}${id}`;
}

export function isVerdictKey(key: string): boolean {
  return key.startsWith(VERDICT_PREFIX);
}

/** The app ID of a verdict key; undefined for any other key or a malformed ID. */
export function appIdOfVerdictKey(key: string): AppId | undefined {
  if (!isVerdictKey(key)) {
    return undefined;
  }
  const digits = key.slice(VERDICT_PREFIX.length);
  return /^[1-9]\d*$/.test(digits) ? toAppId(Number(digits)) : undefined;
}
