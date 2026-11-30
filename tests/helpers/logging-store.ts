import type { KeyValueStore } from "../../src/core/ports";

/** A `KeyValueStore` that logs each call as `get <keys>`, `set <keys>` or `remove <keys>`. */
export interface LoggingStore extends KeyValueStore {
  readonly log: readonly string[];
  /** The key lists of the `get` calls, in order. */
  readonly keysRead: () => readonly string[];
}

/** Runs ahead of the nth `get`, with the keys it reads. */
export type BeforeGet = (getCall: number, keys: readonly string[]) => Promise<void>;

/**
 * Logs the calls to `inner`, and runs `before(n, keys)` ahead of the nth `get`, so a test can
 * change the store between two reads of one run.
 */
export function loggingStore(
  inner: KeyValueStore,
  before: BeforeGet = () => Promise.resolve(),
): LoggingStore {
  const log: string[] = [];
  let gets = 0;
  return {
    log,
    keysRead: () =>
      log.filter((line) => line.startsWith("get ")).map((line) => line.slice("get ".length)),
    async get(keys) {
      gets += 1;
      await before(gets, keys);
      log.push(`get ${keys.join(",")}`);
      return inner.get(keys);
    },
    set(entries) {
      log.push(`set ${[...entries.keys()].join(",")}`);
      return inner.set(entries);
    },
    remove(keys) {
      log.push(`remove ${keys.join(",")}`);
      return inner.remove(keys);
    },
    keys: () => inner.keys(),
  };
}

/** A `loggingStore` hook that holds the next read of one key until the test releases it. */
export interface ReadHold {
  readonly before: BeforeGet;
  /** Holds the next read of `key`; settles once that read waits. */
  hold(key: string): Promise<void>;
  /** Lets the held read go on, against the store as it is then. */
  release(): void;
}

export function readHold(): ReadHold {
  let held: { readonly key: string; readonly reached: () => void; } | undefined;
  let resume: () => void = () => undefined;
  return {
    async before(_getCall, keys) {
      const hold = held;
      if (hold !== undefined && keys.includes(hold.key)) {
        held = undefined;
        await new Promise<void>((resolve) => {
          resume = resolve;
          hold.reached();
        });
      }
    },
    hold(key) {
      return new Promise((reached) => {
        held = { key, reached };
      });
    },
    release() {
      resume();
    },
  };
}
