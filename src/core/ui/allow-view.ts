import type { BareMessageKey } from "../i18n/t";
import {
  type AllowEntries,
  type AllowEntry,
  type AllowScope,
  type ParseKey,
  toAllowScope,
} from "../settings/allow-data";
import type { ScopedList } from "../settings/allow-list";
import { elementFactory, errorLine, FIELD_ERROR, quietButton } from "./element";
import { type FailureDeps, failureText } from "./failure";

/** What marks a "Stop ignoring" button, with the key of the item it restores. */
export const RESTORE_ATTRIBUTE = "data-tks-restore";
/** Names the list a "Stop ignoring" button belongs to. */
export const LIST_ATTRIBUTE = "data-tks-list";
/** Names the scope a "Stop ignoring" button restores the item in. */
export const SCOPE_ATTRIBUTE = "data-tks-scope";

/** What differs between the lists of ignored items: games, developers and publishers. */
export interface AllowSpec<Key> {
  /** Names the list; the heading ids of its groups and its buttons' `data-tks-list` follow it. */
  readonly id: string;
  readonly list: ScopedList<Key>;
  readonly parseKey: ParseKey<Key>;
  readonly title: BareMessageKey;
  readonly saveError: BareMessageKey;
  readonly loadError: BareMessageKey;
  /** The name of an item: a link to the game, or the creator's plain name. */
  nameOf(key: Key, entry: AllowEntry): HTMLElement;
  /** What a screen reader hears after "Stop ignoring" on an item named `name` in the scope. */
  restored(name: string, of: AllowScope): string;
}

/**
 * What every list draws with: the document, the copy, the date format and the id prefix, and the
 * logger of each failure it shows.
 */
export interface AllowViewContext extends FailureDeps {
  readonly doc: Document;
  readonly dates: Intl.DateTimeFormat;
  readonly prefix: string;
  /** The name of a scope: Steam's line for a tag, or all tags. */
  readonly scopeName: (of: AllowScope) => string;
}

/** The heading level of a group's caption, below the card that holds it. */
type CaptionLevel = "h3" | "h4";

/** One list of ignored items, read once per refresh and drawn one scope at a time. */
export interface AllowSource {
  readonly id: string;
  readonly title: BareMessageKey;
  /** Says that the list could not be read, as text. */
  readonly loadErrorKey: BareMessageKey;
  /** Reads the list once. A failed read is kept, and drawn, until the next refresh. */
  refresh(): Promise<void>;
  /** Whether the last read failed. */
  failed(): boolean;
  /** How many items the scope holds; none while the read failed. */
  count(of: AllowScope): number;
  /** The scope's items, newest first, under a caption; undefined when it has none. */
  group(of: AllowScope, caption: string, level: CaptionLevel): HTMLElement | undefined;
  /** Says that the list could not be read, never that nothing is ignored. */
  loadError(): HTMLElement;
  /**
   * Stops ignoring the item a button names and returns what a screen reader hears. A button that
   * names no item, or a failed write, returns undefined; the write error shows under the item.
   */
  restore(button: Element): Promise<string | undefined>;
  /** Empties every scope of the list, after the writes already queued. */
  clear(): Promise<void>;
}

/** The source of one list, drawn from its spec. */
export function createAllowSource<Key extends string | number>(
  spec: AllowSpec<Key>,
  context: AllowViewContext,
): AllowSource {
  const { doc, i18n, dates, prefix, scopeName } = context;
  const element = elementFactory(doc);
  let entries: AllowEntries<Key> | undefined;

  function item(of: AllowScope, key: Key, entry: AllowEntry): HTMLElement {
    const node = element("li", "tks-allow-item");
    const text = element("div");
    const since = dates.format(new Date(entry.added));
    text.append(
      spec.nameOf(key, entry),
      element("span", "tks-allow-meta", i18n.t("options_allow_since", { date: since })),
    );
    const stop = quietButton(doc, i18n.t("options_allow_restore"));
    stop.setAttribute(RESTORE_ATTRIBUTE, String(key));
    stop.setAttribute(LIST_ATTRIBUTE, spec.id);
    stop.setAttribute(SCOPE_ATTRIBUTE, of);
    stop.setAttribute(
      "aria-label",
      i18n.t("options_allow_restore_label", { name: entry.name, scope: scopeName(of) }),
    );
    node.append(text, stop, errorLine(doc, FIELD_ERROR, i18n.t(spec.saveError)));
    return node;
  }

  return {
    id: spec.id,
    title: spec.title,
    loadErrorKey: spec.loadError,

    async refresh() {
      try {
        entries = await spec.list.list();
      } catch (problem: unknown) {
        entries = undefined;
        // Logs the cause; `loadError` draws the line in each scope
        failureText(context, spec.loadError, {}, problem);
      }
    },

    failed: () => entries === undefined,

    clear: () => spec.list.clear(),

    count: (of) => entries?.[of].size ?? 0,

    group(of, caption, level) {
      const listed = entries?.[of];
      if (listed === undefined || listed.size === 0) {
        return undefined;
      }
      const node = element("div", "tks-allow-group");
      const title = element(level, "tks-allow-scope", caption);
      title.id = `${prefix}${spec.id}-${of}`;
      node.setAttribute("role", "group");
      node.setAttribute("aria-labelledby", title.id);
      const list = element("ul", "tks-allow-list");
      const newestFirst = [...listed].sort(([, a], [, b]) => b.added - a.added);
      list.append(...newestFirst.map(([key, entry]) => item(of, key, entry)));
      node.append(title, list);
      return node;
    },

    loadError() {
      const error = errorLine(doc, FIELD_ERROR, i18n.t(spec.loadError));
      error.hidden = false;
      return error;
    },

    async restore(button) {
      const key = spec.parseKey(button.getAttribute(RESTORE_ATTRIBUTE) ?? "");
      const of = toAllowScope(button.getAttribute(SCOPE_ATTRIBUTE));
      if (key === undefined || of === undefined) {
        return undefined;
      }
      const row = button.closest(".tks-allow-item");
      const name = row?.querySelector(".tks-allow-name")?.textContent ?? "";
      try {
        await spec.list.remove(of, key);
      } catch (problem: unknown) {
        // Logs the cause; the item's line holds this text from the start
        failureText(context, spec.saveError, {}, problem);
        const error = row?.querySelector<HTMLElement>(`.${FIELD_ERROR}`);
        if (error !== null && error !== undefined) {
          error.hidden = false;
        }
        return undefined;
      }
      return spec.restored(name, of);
    },
  };
}
