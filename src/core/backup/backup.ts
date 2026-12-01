import { CREATOR_ROLES } from "../creator";
import type { IgnoreLists } from "../ignored";
import type { Clock } from "../ports";
import { parseSettings, wholePatch } from "../settings/settings";
import type { StoredSettings } from "../settings/settings-source";
import { type BackupContents, encodeBackup } from "./format";

/** Where a backup reads from and restores into. */
export interface BackupDeps {
  readonly settings: StoredSettings;
  readonly lists: IgnoreLists;
  readonly clock: Clock;
}

/** A backup ready to download. */
export interface BackupFile {
  readonly name: string;
  readonly text: string;
}

/** What a restore did to the ignore lists. */
export interface RestoreResult {
  /** Entries that were new on this browser; the others stay as they were. */
  readonly added: number;
}

/** Names the file after the product, for the person who finds it in their downloads. */
const FILE_PREFIX = "tag-kit-backup-";

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** `tag-kit-backup-YYYY-MM-DD.json`, in local time. */
function fileName(time: number): string {
  const at = new Date(time);
  const day = [at.getFullYear(), twoDigits(at.getMonth() + 1), twoDigits(at.getDate())].join("-");
  return `${FILE_PREFIX}${day}.json`;
}

/** The backup of what is stored now. Rejects when the settings or a list cannot be read. */
export async function createBackupFile(deps: BackupDeps): Promise<BackupFile> {
  const { settings, lists, clock } = deps;
  const [stored, games, developer, publisher] = await Promise.all([
    settings.read(),
    lists.games.list(),
    lists.creators.developer.list(),
    lists.creators.publisher.list(),
  ]);
  const created = clock.now();
  const text = encodeBackup({
    created,
    settings: parseSettings(stored),
    games,
    creators: { developer, publisher },
  });
  return { name: fileName(created), text };
}

/**
 * Merges the backup's ignore lists into the stored ones, then replaces the settings with its own,
 * which tells every settings subscriber. `merged` hears the result after the merges and before the
 * settings. The merges only add, so a restore that fails half way can run again.
 */
export async function restoreBackup(
  deps: BackupDeps,
  contents: BackupContents,
  merged?: (result: RestoreResult) => void,
): Promise<RestoreResult> {
  const { settings, lists } = deps;
  const added = await Promise.all([
    lists.games.merge(contents.games),
    ...CREATOR_ROLES.map((role) => lists.creators[role].merge(contents.creators[role])),
  ]);
  const result = { added: added.reduce((sum, count) => sum + count, 0) };
  merged?.(result);
  await settings.patch(wholePatch(contents.settings));
  return result;
}
