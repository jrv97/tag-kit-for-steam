import { CREATOR_ROLES, type CreatorKey, type CreatorRole, perRole } from "./creator";
import type { KindId } from "./kinds/id";
import type { Relations } from "./kinds/verdicts";
import type { Logger } from "./log";
import type { Clock, KeyValueStore } from "./ports";
import { ALLOW_ALL, ALLOW_SCOPES, type AllowScope, perScope } from "./settings/allow-data";
import {
  type AllowList,
  createAllowList,
  createCreatorList,
  type CreatorList,
  type ScopedList,
} from "./settings/allow-list";
import type { AppId } from "./types";

/** One set of keys per scope, in page memory. */
type ScopedSets<Key> = Readonly<Record<AllowScope, Set<Key>>>;

/** What the user ignored, in page memory. */
export interface Ignored {
  readonly games: ScopedSets<AppId>;
  /** Per role: the developers or publishers, by creator key. */
  readonly creators: Readonly<Record<CreatorRole, ScopedSets<CreatorKey>>>;
}

/** The stored lists behind `Ignored`. */
export interface IgnoreLists {
  readonly games: AllowList;
  readonly creators: Readonly<Record<CreatorRole, CreatorList>>;
}

/** The stored lists over a store. */
export function createIgnoreLists(store: KeyValueStore, clock: Clock): IgnoreLists {
  return {
    games: createAllowList(store, clock),
    creators: perRole((role) => createCreatorList(store, clock, role)),
  };
}

/** One stored list, or undefined when it cannot be read, which is logged. */
async function readSets<Key>(
  list: ScopedList<Key>,
  logger: Pick<Logger, "error">,
): Promise<ScopedSets<Key> | undefined> {
  try {
    const entries = await list.list();
    return perScope((scope) => new Set(entries[scope].keys()));
  } catch (problem) {
    logger.error(problem);
    return undefined;
  }
}

/** The stored ignore lists as read now; a list that cannot be read is undefined. */
interface ReadLists {
  readonly games: ScopedSets<AppId> | undefined;
  readonly creators: Readonly<Record<CreatorRole, ScopedSets<CreatorKey> | undefined>>;
}

/** Reads the stored ignore lists, each on its own: one that fails does not cost the others. */
async function readIgnored(
  lists: IgnoreLists,
  logger: Pick<Logger, "error">,
): Promise<ReadLists> {
  const [games, developer, publisher] = await Promise.all([
    readSets(lists.games, logger),
    readSets(lists.creators.developer, logger),
    readSets(lists.creators.publisher, logger),
  ]);
  return { games, creators: { developer, publisher } };
}

function noSets<Key>(): ScopedSets<Key> {
  return perScope(() => new Set<Key>());
}

/** The stored ignore lists at start; a list that cannot be read counts as empty. */
export async function loadIgnored(
  lists: IgnoreLists,
  logger: Pick<Logger, "error">,
): Promise<Ignored> {
  const read = await readIgnored(lists, logger);
  return {
    games: read.games ?? noSets(),
    creators: perRole((role) => read.creators[role] ?? noSets()),
  };
}

/** Gives `held` the keys of `fresh` in place; true when that changed it. */
function refill<Key>(held: Set<Key>, fresh: ReadonlySet<Key>): boolean {
  if (held.size === fresh.size && [...fresh].every((key) => held.has(key))) {
    return false;
  }
  held.clear();
  for (const key of fresh) {
    held.add(key);
  }
  return true;
}

/**
 * Reads the stored lists into `ignored` in place, so every surface that holds `ignored` sees
 * them. A list that cannot be read keeps what it held. True when some list changed.
 */
export async function refreshIgnored(
  ignored: Ignored,
  lists: IgnoreLists,
  logger: Pick<Logger, "error">,
): Promise<boolean> {
  const read = await readIgnored(lists, logger);
  const changed = ALLOW_SCOPES.flatMap((scope) => [
    read.games !== undefined && refill(ignored.games[scope], read.games[scope]),
    ...CREATOR_ROLES.map((role) => {
      const sets = read.creators[role];
      return sets !== undefined && refill(ignored.creators[role][scope], sets[scope]);
    }),
  ]);
  return changed.includes(true);
}

/** Whether the scope lists the game, its base game, or one of the creators in its own role. */
function isListed(ignored: Ignored, scope: AllowScope, id: AppId, related: Relations): boolean {
  const { parent, creators } = related;
  return ignored.games[scope].has(id)
    || (parent !== undefined && ignored.games[scope].has(parent))
    || (creators !== undefined
      && CREATOR_ROLES.some((role) =>
        creators[role].some((creator) =>
          creator.keys.some((key) => ignored.creators[role][scope].has(key))
        )
      ));
}

/**
 * Whether the game is ignored for the kind, on its own or for all kinds. A DLC follows its base
 * game (`related.parent`, from Valve's data, see `KindVerdicts`): ignoring the base game for a
 * kind, or for all kinds, ignores its DLC for it too, including a DLC released later, since no
 * list of DLC is kept. A game also follows its creators: it is ignored when one of its developers
 * is on the developer list, or one of its publishers on the publisher list, for the kind or for
 * all kinds (`related.creators`; a creator matches on its clan key or its name key). A relation
 * that is not known leaves the game on its own entries. This is the one place that decides;
 * every surface asks it.
 */
export function isIgnored(
  ignored: Ignored,
  id: AppId,
  kind: KindId,
  related: Relations = {},
): boolean {
  return isListed(ignored, ALLOW_ALL, id, related) || isListed(ignored, kind, id, related);
}
