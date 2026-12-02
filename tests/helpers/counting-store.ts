import type { KeyValueStore } from "../../src/core/ports";

export interface CountingStore extends KeyValueStore {
  /** How many calls of each method the store has seen. */
  readonly calls: { get: number; set: number; remove: number; keys: number; };
  /** The keys of every `get` call, in order. */
  readonly gets: (readonly string[])[];
  /** The keys of every `set` call, in order. */
  readonly sets: (readonly string[])[];
  /** The keys of every `remove` call, in order. */
  readonly removes: (readonly string[])[];
  /** Makes the next calls to `get`, `set` and `remove` reject with `cause`, until `heal()`. */
  break(cause?: Error): void;
  /** Makes the next `set` and `remove` calls reject with `cause`, until `heal()`; `get` works. */
  breakWrites(cause?: Error): void;
  heal(): void;
}

/** Wraps a store and counts its calls, so tests can assert one `get` and one `set` per batch. */
export function countingStore(inner: KeyValueStore): CountingStore {
  const calls = { get: 0, set: 0, remove: 0, keys: 0 };
  const gets: (readonly string[])[] = [];
  const sets: (readonly string[])[] = [];
  const removes: (readonly string[])[] = [];
  // The error each kind of call rejects with while broken
  let readFault: Error | undefined;
  let writeFault: Error | undefined;
  return {
    calls,
    gets,
    sets,
    removes,
    break(cause = new Error()) {
      readFault = cause;
      writeFault = cause;
    },
    breakWrites(cause = new Error()) {
      writeFault = cause;
    },
    heal() {
      readFault = undefined;
      writeFault = undefined;
    },
    get(keys) {
      calls.get += 1;
      gets.push(keys);
      return readFault === undefined ? inner.get(keys) : Promise.reject(readFault);
    },
    set(entries) {
      calls.set += 1;
      sets.push([...entries.keys()]);
      return writeFault === undefined ? inner.set(entries) : Promise.reject(writeFault);
    },
    remove(keys) {
      calls.remove += 1;
      removes.push(keys);
      return writeFault === undefined ? inner.remove(keys) : Promise.reject(writeFault);
    },
    keys() {
      calls.keys += 1;
      return inner.keys();
    },
  };
}
