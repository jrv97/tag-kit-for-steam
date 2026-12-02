import { TksError } from "../errors";
import type { KindId } from "../kinds/id";
import type { Logger } from "../log";
import type { MessageCatalog } from "../ports";
import {
  DEFAULT_SETTINGS,
  parseSettings,
  type Settings,
  type SettingsPatch,
} from "../settings/settings";
import type { StoredSettings } from "../settings/settings-source";
import { errorLine, FIELD_ERROR } from "./element";
import { failureText } from "./failure";

/** The error key of the Tag order card, which holds no `data-tks-setting` control. */
export const ORDER_ERROR = "order";
/** The error key of the power switch, a button outside the delegated `change` path. */
export const POWER_ERROR = "power";

/** The key a save names its error line by: the field, after its kind for a kind's field. */
export function errorKey(field: string, kind?: KindId): string {
  return kind === undefined ? field : `${kind}:${field}`;
}

export interface SettingsSaveDeps {
  readonly doc: Document;
  readonly i18n: MessageCatalog;
  readonly logger: Pick<Logger, "error">;
  readonly settings: StoredSettings;
  /** Draws the form from `current`, after each save that worked or failed. */
  readonly sync: () => void;
  /** Says a saved change through the form's live region. */
  readonly announce: (text: string) => void;
}

/** The settings the form shows, how they are stored, and the lines that say a write failed. */
export interface SettingsSave {
  /** The line above the form that says the stored settings could not be read. */
  readonly loadError: HTMLElement;
  /** The stored settings, or the defaults while they cannot be read. */
  current(): Settings;
  /** Whether the stored settings could not be read; nothing is saved over them then. */
  failed(): boolean;
  /** A hidden line that says a save failed, filed under each key a save can name. */
  fieldError(...keys: readonly string[]): HTMLElement;
  /** Reads the stored settings; false when that failed, which shows the load error. */
  load(): Promise<boolean>;
  /** Takes settings that arrived from storage, which ends a failed load. */
  receive(value: unknown): void;
  /** Stores a patch and says `spoken`; while the load failed it only syncs. */
  save(patch: SettingsPatch, key: string, spoken?: string): Promise<void>;
}

export function createSettingsSave(deps: SettingsSaveDeps): SettingsSave {
  const { doc, i18n, settings } = deps;
  const errors = new Map<string, HTMLElement>();
  const loadError = errorLine(doc, FIELD_ERROR, i18n.t("error_settings_load"));
  let current: Settings = DEFAULT_SETTINGS;
  let loadFailed = false;

  return {
    loadError,
    current: () => current,
    failed: () => loadFailed,
    fieldError(...keys) {
      const line = errorLine(doc, FIELD_ERROR, i18n.t("error_settings_save"));
      for (const key of keys) {
        errors.set(key, line);
      }
      return line;
    },
    async load() {
      try {
        current = parseSettings(await settings.read());
        return true;
      } catch (problem: unknown) {
        loadFailed = true;
        loadError.textContent = failureText(
          deps,
          new TksError("error_settings_load", {}, { cause: problem }),
        );
        loadError.hidden = false;
        return false;
      }
    },
    receive(value) {
      current = parseSettings(value);
      loadFailed = false;
      loadError.hidden = true;
    },
    async save(patch, key, spoken = i18n.t("notice_settings_saved")) {
      if (loadFailed) {
        deps.sync();
        return;
      }
      const error = errors.get(key);
      try {
        current = await settings.patch(patch);
      } catch (problem: unknown) {
        const text = failureText(deps, new TksError("error_settings_save", {}, { cause: problem }));
        deps.sync();
        if (error !== undefined) {
          error.textContent = text;
          error.hidden = false;
        }
        return;
      }
      deps.sync();
      if (error !== undefined) {
        error.hidden = true;
      }
      deps.announce(spoken);
    },
  };
}
