import type { FacetDefinition, FacetId, TagKind } from "../kinds/kind";
import { titledCard } from "./card-parts";
import { newTabLink } from "./element";
import {
  colorField,
  type ControlContext,
  facetsField,
  filterField,
  filterSegment,
  type KindControls,
  switchField,
} from "./kind-controls";
import { keyText } from "./kind-keys";
import { errorKey } from "./settings-save";
import { tabHash } from "./tab-id";

/** ARIA tokens, not copy. */
const TRUE = "true";
/** Names the tab a popup row's link opens. */
export const OPEN_TAB_ATTRIBUTE = "data-tks-open-tab";

/** A tag's settings as drawn: its card or its popup row, with the controls `syncKind` sets. */
interface KindView {
  readonly node: HTMLElement;
  readonly controls: KindControls;
}

/** What a tag's card holds beyond its own controls. */
interface KindCardParts {
  /** The on or off cue on the tag's tab. */
  readonly state: HTMLElement;
  /** The tag's chip text fields and their preview. */
  readonly chipRows: readonly HTMLElement[];
  /** Labels the badge switch shortly, where space is tight. */
  readonly short: boolean;
}

/** One tag's settings, titled with Steam's line for it: the kind switch, then the rest. */
export function kindCard(ctx: ControlContext, kind: TagKind, parts: KindCardParts): KindView {
  const { doc, element, i18n, prefix } = ctx;
  const { section } = titledCard(doc, i18n.t(kind.messages.heading), prefix + kind.id, "h2");
  const enabled = switchField(
    ctx,
    kind.id,
    "enabled",
    "options_kind_enabled",
    i18n.t("options_kind_enabled_help"),
  );
  const badge = switchField(
    ctx,
    kind.id,
    "badge",
    parts.short ? "options_badges_short" : "options_badges",
    i18n.t("options_badges_help", { label: i18n.t(kind.messages.chip) }),
  );
  const banner = switchField(
    ctx,
    kind.id,
    "banner",
    "options_banner",
    i18n.t("options_banner_help"),
  );
  const filter = filterField(ctx, kind);
  const color = colorField(ctx, kind);
  const facetList: readonly FacetDefinition<FacetId>[] = kind.facets ?? [];
  const facets = facetList.length === 0 ? undefined : facetsField(ctx, kind, facetList);
  const options = element("fieldset", "tks-kind-options");
  if (facets !== undefined) {
    options.append(facets.row);
  }
  options.append(badge.row, banner.row, ...parts.chipRows, color.row, filter.row);
  section.append(enabled.row, options);
  return {
    node: section,
    controls: {
      options,
      state: parts.state,
      switches: new Map([
        ["enabled", enabled.input],
        ["badge", badge.input],
        ["banner", banner.input],
      ]),
      radios: filter.radios,
      filterHelp: filter.help,
      badgeHelp: badge.help,
      facets: facets?.boxes ?? new Map(),
      color: color.controls,
    },
  };
}

/** A tag's key, shown, and its full name for screen readers, which starts with it. */
export function kindName(
  { element, i18n }: ControlContext,
  kind: TagKind,
  className: string,
): readonly HTMLElement[] {
  const text = keyText(i18n, kind);
  const label = element("span", className, text.label);
  label.setAttribute("aria-hidden", TRUE);
  return [label, element("span", "tks-vh", text.name)];
}

/** A popup row: the tag's name, a link to its tab, then its list filter and kind switch. */
export function kindRow(
  ctx: ControlContext,
  kind: TagKind,
  allSettingsUrl: string | undefined,
): KindView {
  const { doc, element, i18n, prefix } = ctx;
  const row = element("div", "tks-kind-row");
  const link = newTabLink(doc, "tks-kind-link", `${allSettingsUrl ?? ""}${tabHash(kind.id)}`);
  link.id = `${prefix}${kind.id}-name`;
  link.setAttribute(OPEN_TAB_ATTRIBUTE, kind.id);
  link.append(...kindName(ctx, kind, "tks-tab-label"));
  const filterName = element("span", "tks-vh", i18n.t("options_filter_label"));
  filterName.id = `${prefix}${kind.id}-filter`;
  const { segment, radios } = filterSegment(ctx, kind, `${link.id} ${filterName.id}`);
  const enabled = element("input", "tks-toggle");
  enabled.type = "checkbox";
  enabled.setAttribute("role", "switch");
  enabled.setAttribute("aria-labelledby", link.id);
  enabled.setAttribute("data-tks-setting", "enabled");
  enabled.setAttribute("data-tks-for", kind.id);
  // One line under the row says a failed save of either control
  const error = ctx.error(errorKey("enabled", kind.id), errorKey("filter", kind.id));
  row.append(link, filterName, segment, enabled, error);
  return {
    node: row,
    controls: {
      options: segment,
      state: undefined,
      switches: new Map([["enabled", enabled]]),
      radios,
      filterHelp: undefined,
      badgeHelp: undefined,
      facets: new Map(),
      color: undefined,
    },
  };
}
