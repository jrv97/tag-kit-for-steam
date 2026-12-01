import { KIND_IDS, type KindId } from "../kinds/id";

/** The first tab: the sample settings, language, colors, ignore lists and the tag order. */
export const GENERAL_TAB = "general";
/** The tab of the backup file. */
export const BACKUPS_TAB = "backups";
/** The tab of what this build keeps on the device: lookup results, resets, privacy. */
export const DATA_TAB = "data";

/** The tabs that are no tag's, in the order they show; the tags follow them. */
export const FIXED_TABS = [GENERAL_TAB, BACKUPS_TAB, DATA_TAB] as const;

/** One of the tabs that are no tag's. */
export type FixedTabId = (typeof FIXED_TABS)[number];

/** The last of the fixed tabs, which the tags' tabs follow. */
export const LAST_FIXED_TAB = FIXED_TABS.reduce((_, each) => each);

/** A settings tab: one of the fixed tabs, or one tag kind's. */
export type TabId = FixedTabId | KindId;

/** Every tab id, the fixed tabs first, then each kind in registry order. */
export const TAB_IDS: readonly TabId[] = [...FIXED_TABS, ...KIND_IDS];

/** The fragment parameter that names a tab: `#tab=<id>`. */
const TAB_PARAM = "tab";

/** The tab a value names, or undefined for anything else. */
export function toTabId(value: string | null | undefined): TabId | undefined {
  return TAB_IDS.find((id) => id === value);
}

/** The tab a location fragment names (`#tab=drm`), or undefined when it names none we know. */
export function parseTabHash(hash: string): TabId | undefined {
  return toTabId(new URLSearchParams(hash.replace(/^#/, "")).get(TAB_PARAM));
}

/** The fragment that opens a tab, for a link to the options page. */
export function tabHash(id: TabId): string {
  return `#${new URLSearchParams({ [TAB_PARAM]: id }).toString()}`;
}

/** The order of the tabs: the fixed tabs first, outside the order, then the kinds in it. */
export function tabsInOrder(order: readonly KindId[]): readonly TabId[] {
  return [...FIXED_TABS, ...order];
}
