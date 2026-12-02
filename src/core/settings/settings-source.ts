import type { KeyValueStore, SettingsSource, Unsubscribe } from "../ports";
import { createSerial } from "../serial";
import { SETTINGS_KEY } from "../storage-keys";
import { migrateSettings, readSettingsValue } from "./migrate";
import {
  applyPatch,
  encodeSettings,
  parseSettings,
  type Settings,
  type SettingsPatch,
} from "./settings";

/**
 * Reports changes made by other tabs. The platform adapter supplies it from its own change event
 * (`storage.onChanged`, `GM_addValueChangeListener`) and passes the new stored settings value; a
 * platform without one passes nothing, and other tabs' changes then wait for a reload.
 */
export type RemoteSettingsChanges = (listener: (value: unknown) => void) => Unsubscribe;

/** The stored settings: a `SettingsSource` that can also change them. */
export interface StoredSettings extends SettingsSource {
  /**
   * Replaces the fields of `patch` in the settings stored now, writes them and returns them.
   * Patches from one context run in turn; two tabs at once can still lose one.
   */
  patch(patch: SettingsPatch): Promise<Settings>;
}

/**
 * `SettingsSource` over a `KeyValueStore`. Subscribers hear this context's writes, the other
 * tabs' changes from `remote` and a new value a read finds, without telling the same value twice.
 * A read copies v1 settings.
 */
export function createSettingsSource(
  store: KeyValueStore,
  remote?: RemoteSettingsChanges,
): StoredSettings {
  const listeners = new Set<(value: unknown) => void>();
  let lastTold: string | undefined;
  // Counts the values heard, so a read that ran while one came in does not tell over it
  let heard = 0;
  let unsubscribeRemote: Unsubscribe | undefined;
  const serial = createSerial();

  function tell(value: unknown): void {
    heard += 1;
    const signature = JSON.stringify(value);
    if (signature === lastTold) {
      return;
    }
    lastTold = signature;
    for (const listener of listeners) {
      try {
        listener(value);
      } catch {
        // A subscriber's failure is its own; the write that told it has landed.
      }
    }
  }

  async function write(settings: Settings): Promise<void> {
    // Never put defaults over v1 settings that were not copied: a failed copy rejects the write.
    await migrateSettings(store);
    const value = encodeSettings(settings);
    await store.set(new Map([[SETTINGS_KEY, value]]));
    tell(value);
  }

  return {
    async read() {
      const before = heard;
      const value = await readSettingsValue(store);
      // A change this context missed, as in the bfcache, reaches the subscribers too
      if (heard === before) {
        tell(value);
      }
      return value;
    },

    patch(patch) {
      return serial(async () => {
        const next = applyPatch(parseSettings(await readSettingsValue(store)), patch);
        await write(next);
        return next;
      });
    },

    subscribe(listener) {
      listeners.add(listener);
      unsubscribeRemote ??= remote?.(tell);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          unsubscribeRemote?.();
          unsubscribeRemote = undefined;
        }
      };
    },
  };
}
