import * as v from "valibot";
import { readSample } from "../backup/sample";
import { CREATOR_ROLES, type CreatorKey, type CreatorRole, toCreatorKey } from "../creator";
import { detach } from "../dom";
import { TksError } from "../errors";
import { PRIVACY_POLICY_URL, releaseNotesUrl } from "../feedback-links";
import { dateFormat, languageTag } from "../i18n/intl";
import type { BareMessageKey } from "../i18n/t";
import type { IgnoreLists } from "../ignored";
import { type HexColor, readTypedColor } from "../kinds/color";
import { KIND_IDS, type KindId } from "../kinds/id";
import type { FacetDefinition, FacetId, TagKind } from "../kinds/kind";
import {
  type KindSettings,
  LIST_FILTERS,
  type ListFilter,
  readTagged,
  type TaggedFacets,
  taggedFacets,
} from "../kinds/kind-settings";
import { KIND_BY_ID, KINDS } from "../kinds/registry";
import { sameList } from "../lists";
import type { Logger } from "../log";
import type { KeyValueStore, MessageCatalog } from "../ports";
import type { ProgressSource } from "../progress";
import { createSerial } from "../serial";
import { ALLOW_ALL, type AllowScope, parseGameKey } from "../settings/allow-data";
import {
  AUTO_LOCALE,
  DEFAULT_SETTINGS,
  LocaleSchema,
  parseSettings,
  type Settings,
  type SettingsPatch,
} from "../settings/settings";
import type { StoredSettings } from "../settings/settings-source";
import type { AppId } from "../types";
import {
  type AllowSource,
  type AllowSpec,
  createAllowSource,
  LIST_ATTRIBUTE,
  RESTORE_ATTRIBUTE,
  SCOPE_ATTRIBUTE,
} from "./allow-view";
import { announce, liveRegion } from "./announce";
import { type BackupCardDeps, createBackupCard } from "./backup-card";
import { ownText } from "./badge";
import { type ActionCard, cardButton, titledCard } from "./card-parts";
import { createChipFields } from "./chip-fields";
import { elementFactory, errorLine, FIELD_ERROR, newTabLink, quietButton } from "./element";
import { facetChoiceKey } from "./facet-choices";
import { failureText } from "./failure";
import { createFeedbackFooter } from "./feedback-footer";
import { parseIcon } from "./icon";
import { KIND_ATTRIBUTE, setColorOnce } from "./kind-attributes";
import { chipText } from "./kind-details";
import { keyDescription, keyText } from "./kind-keys";
import { createLoadStrip } from "./load-strip";
import { createLookupCard } from "./lookup-card";
import { createOrderCard, type OrderCard } from "./order-card";
import { createPowerSwitch } from "./power-switch";
import type { ReleaseNotice } from "./release-notice";
import { createResetCard } from "./reset-card";
import { createSampleCard, type SampleCard } from "./sample-card";
import { adoptStyles, SETTINGS_CSS, TOKENS_CSS } from "./styles";
import {
  BACKUPS_TAB,
  DATA_TAB,
  FIXED_TABS,
  type FixedTabId,
  GENERAL_TAB,
  LAST_FIXED_TAB,
  TAB_IDS,
  tabHash,
  type TabId,
  tabsInOrder,
  toTabId,
} from "./tab-id";
import { createTabs, type Tabs } from "./tabs";
import type { UiState } from "./ui-state";

/** The full options page, or the compact toolbar popup and userscript dialog. */
export type SettingsContext = "page" | "popup";

/** Tabs with every setting, or a row per tag with its name, list filter and kind switch. */
type SettingsLayout = "tabs" | "list";

/** The product heading above the cards: name, version and, where an icon file ships, the icon. */
interface SettingsHeader {
  /** The release version, from `package.json` through the manifest or the userscript header. */
  readonly version: string;
  /** The icon shown at 32px: `icon-48.png` on the page, `icon-32.png` in the popup. */
  readonly iconUrl?: string;
  /** Said once in the popup: the intro under the header, or the update line for the version. */
  readonly notice?: ReleaseNotice;
}

export interface SettingsFormDeps {
  readonly i18n: MessageCatalog;
  /** Logs each failure the form catches, with its cause. */
  readonly logger: Pick<Logger, "error">;
  readonly settings: StoredSettings;
  /** The games, developers and publishers the user ignored. */
  readonly lists: IgnoreLists;
  /** The tab last shown, kept across visits. */
  readonly uiState: UiState;
  /** Density and the page-only pieces: the privacy card and the long footer. */
  readonly context: SettingsContext;
  /**
   * Tabs on the page and in the dialog, each tag with a color field; one row per tag in the
   * toolbar popup, without one.
   */
  readonly layout: SettingsLayout;
  /** The catalog locales this build ships, for the language picker. */
  readonly locales: readonly string[];
  /** Renders the product heading; omitted where the host already titles the form. */
  readonly header?: SettingsHeader;
  /** The full options page, behind the popup's gear and its tag names. */
  readonly allSettingsUrl?: string;
  /**
   * Opens the options page from the popup, on a tag's tab, or as it was left for the gear. The
   * links do without it.
   */
  readonly openSettings?: (id: TabId | undefined) => void;
  /** Leaves the settings for the store tab they came from; draws the header's Go back. */
  readonly goBack?: () => void;
  /** Gives the form its Sample settings and Backup cards; the toolbar popup has none. */
  readonly backup?: BackupFormDeps;
  /**
   * The store behind the settings, the lists and the stored verdicts. It gives Data its Lookup
   * results and Reset cards; the toolbar popup has none.
   */
  readonly store?: KeyValueStore;
  /** The tab to show first, from the page's location fragment; else the stored one. */
  readonly initialTab?: TabId;
  /** Hears each tab shown after the first, for the page to mirror in its fragment. */
  readonly onTabChange?: (id: TabId) => void;
  /**
   * The store page's load progress, which the popup and the dialog show in a strip under the
   * header; the full page passes none.
   */
  readonly progress?: ProgressSource;
  /**
   * Where the power switch goes when the host titles the form itself, as the userscript dialog's
   * head does. The popup and the page draw it in their own header.
   */
  readonly powerSlot?: HTMLElement;
}

/**
 * The download and file chooser of the Backup card, the clock that dates a backup, and the
 * restore report a page keeps across its reload.
 */
type BackupFormDeps = Pick<BackupCardDeps, "files" | "clock" | "restored" | "onRestoring">;

export interface SettingsForm {
  /** Reads the ignore lists again, after another tab changed one. */
  refreshAllowList(): Promise<void>;
  /** Shows a tab asked for from outside: a new location fragment, or the popup's request. */
  selectTab(id: TabId): void;
  /** Stops listening and empties the root. */
  destroy(): void;
}

const STORE_APP_URL = "https://store.steampowered.com/app/";

/** ARIA tokens, not copy. */
const TRUE = "true";
const TAB_ROLE = "tab";
/** Names the tab a popup row's link opens. */
const OPEN_TAB_ATTRIBUTE = "data-tks-open-tab";
/** Marks the popup's gear, which opens the options page on the tab shown last. */
const OPEN_SETTINGS_ATTRIBUTE = "data-tks-open-settings";
/** An original gear, eight teeth around a hole on a 48 unit grid (`parseIcon`). */
const GEAR_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">'
  + '<path fill-rule="evenodd" d="M40 26 45 30 43 35 37 34 34 37 35 43 30 45 26 40 22 40 18 45 '
  + "13 43 14 37 11 34 5 35 3 30 8 26 8 22 3 18 5 13 11 14 14 11 13 5 18 3 22 8 26 8 30 3 35 5 34 "
  + '11 37 14 43 13 45 18 40 22ZM31 24a7 7 0 1 0-14 0 7 7 0 1 0 14 0Z"/></svg>';

/** The header icon's rendered size in CSS pixels (components.mdx section 6). */
const ICON_SIZE = 32;

/** What a control changes, named in its `data-tks-setting`. A kind's control names its kind. */
const FIELDS = ["enabled", "badge", "banner", "filter", "facets", "color", "locale"] as const;
type Field = (typeof FIELDS)[number];
const FieldSchema = v.picklist(FIELDS);
const KindIdSchema = v.picklist(KIND_IDS);

/** The switches of a kind, which `data-tks-setting` names as the kind setting they flip. */
type SwitchField = "enabled" | "badge" | "banner";

/** What names each tab that is no tag's, on the tab and as the heading over its cards. */
const FIXED_TAB_TITLES: Readonly<Record<FixedTabId, BareMessageKey>> = {
  general: "options_tab_general",
  backups: "options_tab_backups",
  data: "options_tab_data",
};

const FILTER_LABELS: Readonly<Record<ListFilter, BareMessageKey>> = {
  off: "options_filter_off",
  dim: "options_filter_dim",
  hide: "options_filter_hide",
};
const FILTER_HELP: Readonly<Record<ListFilter, BareMessageKey>> = {
  off: "options_filter_off_help",
  dim: "options_filter_dim_help",
  hide: "options_filter_hide_help",
};

/** How a kind's values are picked: a radio per value for one, a checkbox per value for many. */
const FACET_CONTROLS: Readonly<
  Record<
    TaggedFacets["pick"],
    {
      readonly type: "radio" | "checkbox";
      readonly label: BareMessageKey;
      readonly help: BareMessageKey;
    }
  >
> = {
  one: { type: "radio", label: "options_facet_label", help: "options_facet_help" },
  many: { type: "checkbox", label: "options_facets_label", help: "options_facets_help" },
};

/** What marks the Reset button of a color field, with the kind it resets. */
const COLOR_RESET_ATTRIBUTE = "data-tks-color-reset";
/** What marks the color square of a color field, with its kind. */
const PICKER_ATTRIBUTE = "data-tks-picker";
/** The default violet, accent 400 of tokens.css, which the square shows while no color is set. */
export const DEFAULT_TAG_COLOR = "#8f73f3";

/** The controls of one kind's color field. */
interface ColorControls {
  readonly input: HTMLInputElement;
  /** The color square, the browser's own picker; the hex text stays the readout. */
  readonly picker: HTMLInputElement;
  /** Shown only while a color is set. */
  readonly reset: HTMLButtonElement;
  /** Names the text as no hex color; shown while the text is invalid. */
  readonly invalid: HTMLElement;
}

/** The controls of one kind, which `sync` sets from the stored settings. */
interface KindControls {
  /** What the kind switch turns off: a fieldset that stays in place, disabled and dimmed. */
  readonly options: HTMLFieldSetElement;
  /** The on or off cue on the kind's tab; a popup row has none. */
  readonly state: HTMLElement | undefined;
  readonly switches: ReadonlyMap<SwitchField, HTMLInputElement>;
  readonly radios: ReadonlyMap<ListFilter, HTMLInputElement>;
  readonly filterHelp: HTMLElement | undefined;
  /** One radio or checkbox per value a kind with facets can tag; empty for the other kinds. */
  readonly facets: ReadonlyMap<FacetId, HTMLInputElement>;
  /** Absent where the form has no color fields. */
  readonly color: ColorControls | undefined;
}

/** The card of what is ignored in one scope: all tags in General, one tag in its own tab. */
interface ScopeCard {
  readonly of: AllowScope;
  readonly section: HTMLElement;
  readonly title: HTMLElement;
  readonly body: HTMLElement;
}

let mounts = 0;

/** The locale's name in its own language, or the code when `Intl` does not know it. */
function autonym(locale: string): string {
  const tag = languageTag(locale);
  try {
    return new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? locale;
  } catch {
    return locale;
  }
}

/** The patch that sets some fields of one kind. */
function forKind(id: KindId, settings: Partial<KindSettings>): SettingsPatch {
  return { kinds: { [id]: settings } };
}

/** The error key of the Tag order card, which holds no `data-tks-setting` control. */
const ORDER_ERROR = "order";
/** The error key of the power switch, a button outside the delegated `change` path. */
const POWER_ERROR = "power";

function errorKey(field: string, kind?: KindId): string {
  return kind === undefined ? field : `${kind}:${field}`;
}

/**
 * Mounts the settings and the ignore lists into `root` as tabs: General, then one per tag. Each
 * change is a patch of the stored settings, applied at once. One delegated listener per event
 * type on the root serves every control (rule 13); the tab list holds the one for tab keys.
 */
export async function mountSettingsForm(
  root: HTMLElement,
  deps: SettingsFormDeps,
): Promise<SettingsForm> {
  const { i18n, settings, lists, context } = deps;
  const doc = root.ownerDocument;
  mounts += 1;
  const prefix = `tks-${String(mounts)}-`;
  const dates = dateFormat(i18n.locale);
  /** The page header's Go back, when the page has a way back. */
  let goBackButton: HTMLButtonElement | undefined;

  const scope = root.getRootNode();
  if (scope === doc) {
    adoptStyles(doc, TOKENS_CSS);
    adoptStyles(doc, SETTINGS_CSS);
  } else if (scope instanceof ShadowRoot) {
    adoptStyles(scope, SETTINGS_CSS);
  }

  /** A stored tab that cannot be read leaves General. */
  async function readTab(): Promise<TabId | undefined> {
    try {
      return await deps.uiState.read();
    } catch (problem: unknown) {
      deps.logger.error(new TksError("error_ui_state_read", {}, { cause: problem }));
      return undefined;
    }
  }
  const firstTab = deps.initialTab !== undefined || deps.layout === "list"
    ? Promise.resolve(deps.initialTab)
    : readTab();

  const element = elementFactory(doc);

  function fieldError(): HTMLElement {
    return errorLine(doc, FIELD_ERROR, i18n.t("error_settings_save"));
  }

  function card(title: string, id: string, level: "h2" | "h3" = "h3"): HTMLElement {
    return titledCard(doc, title, prefix + id, level).section;
  }

  /** The header, then the intro on a popup's first open. */
  function header(info: SettingsHeader): HTMLElement[] {
    const node = element("header", "tks-options-header");
    if (info.iconUrl !== undefined) {
      const icon = element("img");
      icon.src = info.iconUrl;
      icon.alt = "";
      icon.width = ICON_SIZE;
      icon.height = ICON_SIZE;
      node.append(icon);
    }
    const text = element("div");
    text.append(element("h1", "tks-options-title", i18n.t("ext_name")), versionLine(info));
    node.append(text);
    node.append(power.element);
    if (deps.allSettingsUrl !== undefined) {
      node.append(gear(deps.allSettingsUrl));
    }
    if (deps.goBack !== undefined) {
      goBackButton = cardButton(doc, i18n.t("options_go_back"), "undo-2");
      node.append(goBackButton);
    }
    return info.notice === "intro"
      ? [node, element("p", "tks-intro", i18n.t("options_intro"))]
      : [node];
  }

  /** The version, or once after an update the version it updated to and a link to its notes. */
  function versionLine({ version, notice }: SettingsHeader): HTMLElement {
    if (notice !== "updated") {
      return element("div", "tks-options-version", i18n.t("options_version", { version }));
    }
    const updated = element(
      "span",
      "tks-options-updated",
      i18n.t("options_version_updated", {
        version,
      }),
    );
    updated.id = `${prefix}updated`;
    const notes = newTabLink(doc, "", releaseNotesUrl(version), i18n.t("options_whats_new"));
    notes.setAttribute("aria-describedby", updated.id);
    const line = element("div", "tks-options-version");
    // The gap spaces them on screen; the space keeps copied text apart.
    line.append(updated, " ", notes);
    return line;
  }

  /** The popup's way to every setting: a gear link. */
  function gear(url: string): HTMLElement {
    const link = newTabLink(doc, "tks-gear", url);
    link.setAttribute(OPEN_SETTINGS_ATTRIBUTE, "");
    link.title = i18n.t("options_all_settings");
    link.setAttribute("aria-label", link.title);
    const icon = parseIcon(doc, GEAR_SVG);
    if (icon !== undefined) {
      link.append(icon);
    }
    return link;
  }

  const errors = new Map<string, HTMLElement>();
  const controls = new Map<KindId, KindControls>();

  // In the header, before the gear; or in the host's slot when the host titles the form
  const power = createPowerSwitch(doc, i18n);
  const flips = createSerial();
  const powerError = fieldError();
  errors.set(POWER_ERROR, powerError);
  power.element.append(powerError);
  // A host's slot sits outside the root, so it hears its own clicks once the form is ready
  const slot = deps.header === undefined ? deps.powerSlot : undefined;
  slot?.append(power.element);

  function switchField(
    kind: KindId,
    field: SwitchField,
    label: BareMessageKey,
    help: string,
  ): {
    readonly row: HTMLElement;
    readonly input: HTMLInputElement;
    readonly help: HTMLElement;
  } {
    const row = element("label", "tks-field");
    const input = element("input", "tks-toggle");
    input.type = "checkbox";
    input.setAttribute("role", "switch");
    input.setAttribute("data-tks-setting", field);
    input.setAttribute("data-tks-for", kind);
    const error = fieldError();
    errors.set(errorKey(field, kind), error);
    const helpText = element("span", "tks-field-help", help);
    row.append(element("span", "tks-field-label", i18n.t(label)), input, helpText, error);
    return { row, input, help: helpText };
  }

  /** Show, Dim and Hide: a fieldset of radios, labelled by the elements `labelledBy` names. */
  function filterSegment(kind: TagKind, labelledBy: string): {
    readonly segment: HTMLFieldSetElement;
    readonly radios: ReadonlyMap<ListFilter, HTMLInputElement>;
  } {
    const segment = element("fieldset", "tks-segment");
    segment.setAttribute("aria-labelledby", labelledBy);
    const name = `${prefix}${kind.id}-filter-value`;
    const radios = new Map<ListFilter, HTMLInputElement>();
    for (const value of LIST_FILTERS) {
      const input = element("input");
      input.type = "radio";
      input.name = name;
      input.id = `${name}-${value}`;
      input.value = value;
      input.setAttribute("data-tks-setting", "filter");
      input.setAttribute("data-tks-for", kind.id);
      radios.set(value, input);
      const text = element("label", "", i18n.t(FILTER_LABELS[value]));
      text.htmlFor = input.id;
      segment.append(input, text);
    }
    return { segment, radios };
  }

  /** The list filter: a labelled fieldset of radios, with help that follows the choice. */
  function filterField(kind: TagKind): {
    readonly row: HTMLElement;
    readonly radios: ReadonlyMap<ListFilter, HTMLInputElement>;
    readonly help: HTMLElement;
  } {
    const row = element("div", "tks-field");
    row.setAttribute("data-tks-layout", "stacked");
    const label = element("span", "tks-field-label", i18n.t("options_filter_label"));
    label.id = `${prefix}${kind.id}-filter`;
    const { segment, radios } = filterSegment(kind, label.id);
    const help = element("span", "tks-field-help");
    const error = fieldError();
    errors.set(errorKey("filter", kind.id), error);
    row.append(label, segment, help, error);
    return { row, radios, help };
  }

  /**
   * The values a kind tags: a labelled fieldset with a control per value, in Steam's words. A kind
   * that tags one value gets radios, one that tags many gets checkboxes.
   */
  function facetsField(kind: TagKind, facets: readonly FacetDefinition<FacetId>[]): {
    readonly row: HTMLElement;
    readonly boxes: ReadonlyMap<FacetId, HTMLInputElement>;
  } {
    const control = FACET_CONTROLS[kind.defaults.tagged?.pick ?? "many"];
    const row = element("div", "tks-field");
    row.setAttribute("data-tks-layout", "stacked");
    const label = element("span", "tks-field-label", i18n.t(control.label));
    label.id = `${prefix}${kind.id}-facets`;
    const group = element("fieldset", "tks-checks");
    group.setAttribute("aria-labelledby", label.id);
    const boxes = new Map<FacetId, HTMLInputElement>();
    const heading = i18n.t(kind.messages.heading);
    for (const facet of facets) {
      const input = element("input");
      input.type = control.type;
      input.name = label.id;
      input.value = facet.id;
      input.setAttribute("data-tks-setting", "facets");
      input.setAttribute("data-tks-for", kind.id);
      boxes.set(facet.id, input);
      const choice = i18n.t(facetChoiceKey(kind.id, facet));
      // The name adds the tag, which the group's label leaves out
      input.setAttribute("aria-label", i18n.t("options_facet_choice_label", { choice, heading }));
      const text = element("label");
      text.append(input, choice);
      group.append(text);
    }
    const error = fieldError();
    errors.set(errorKey("facets", kind.id), error);
    row.append(
      label,
      group,
      element("span", "tks-field-help", i18n.t(control.help)),
      error,
    );
    return { row, boxes };
  }

  /** The full color help, once in General; every color field points at it. */
  const colorHelp = element("p", "tks-field-help", i18n.t("options_color_help"));
  colorHelp.id = `${prefix}color-help`;

  /**
   * A tag's color field: a color square that opens the browser's own picker, a text box for the
   * hex code, and Reset. The square and the words are redundant on purpose, so the color is never
   * the only cue, and the two stay in step both ways.
   */
  function colorField(kind: TagKind): {
    readonly row: HTMLElement;
    readonly controls: ColorControls;
  } {
    const row = element("div", "tks-field tks-color");
    row.setAttribute("data-tks-layout", "stacked");
    row.setAttribute(KIND_ATTRIBUTE, kind.id);
    const label = element("label", "tks-field-label", i18n.t("options_color_label"));
    const input = element("input", "tks-input");
    input.type = "text";
    input.id = `${prefix}${kind.id}-color`;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = i18n.t("options_color_placeholder");
    input.setAttribute("data-tks-setting", "color");
    input.setAttribute("data-tks-for", kind.id);
    label.htmlFor = input.id;
    const heading = i18n.t(kind.messages.heading);
    const picker = element("input", "tks-color-pick");
    picker.type = "color";
    picker.value = DEFAULT_TAG_COLOR;
    picker.setAttribute(PICKER_ATTRIBUTE, kind.id);
    picker.setAttribute("aria-label", i18n.t("options_color_pick_label", { heading }));
    const reset = quietButton(doc, i18n.t("options_color_reset"));
    reset.setAttribute(COLOR_RESET_ATTRIBUTE, kind.id);
    reset.setAttribute("aria-label", i18n.t("options_color_reset_label", { heading }));
    const entry = element("div", "tks-color-entry");
    entry.append(picker, input, reset);
    const help = element("span", "tks-field-help", i18n.t("options_color_help_short"));
    const invalid = errorLine(doc, FIELD_ERROR, i18n.t("options_color_invalid"));
    invalid.id = `${input.id}-invalid`;
    input.setAttribute("aria-describedby", [colorHelp.id, invalid.id].join(" "));
    const error = fieldError();
    errors.set(errorKey("color", kind.id), error);
    row.append(label, entry, help, invalid, error);
    return { row, controls: { input, picker, reset, invalid } };
  }

  /** The help under each badge switch, which names the tag's chip as it shows. */
  const badgeHelp = new Map<KindId, HTMLElement>();

  /** Each tag's chip text fields and the preview of its chips, in its card. */
  const chipFields = createChipFields({
    doc,
    i18n,
    idPrefix: prefix,
    error: (field, id) => {
      const error = fieldError();
      errors.set(errorKey(field, id), error);
      return error;
    },
    save: async (patch, field, id) => {
      if (loadFailed) {
        sync();
      } else {
        await save(patch, errorKey(field, id));
      }
    },
  });

  /** One tag's settings, titled with Steam's line for it: the kind switch, then the rest. */
  function kindCard(kind: TagKind, state: HTMLElement): HTMLElement {
    const section = card(i18n.t(kind.messages.heading), kind.id, "h2");
    const enabled = switchField(
      kind.id,
      "enabled",
      "options_kind_enabled",
      i18n.t("options_kind_enabled_help"),
    );
    const badge = switchField(
      kind.id,
      "badge",
      context === "popup" ? "options_badges_short" : "options_badges",
      i18n.t("options_badges_help", { label: i18n.t(kind.messages.chip) }),
    );
    const banner = switchField(
      kind.id,
      "banner",
      "options_banner",
      i18n.t("options_banner_help"),
    );
    badgeHelp.set(kind.id, badge.help);
    const filter = filterField(kind);
    const color = colorField(kind);
    const facetList: readonly FacetDefinition<FacetId>[] = kind.facets ?? [];
    const facets = facetList.length === 0 ? undefined : facetsField(kind, facetList);
    const options = element("fieldset", "tks-kind-options");
    if (facets !== undefined) {
      options.append(facets.row);
    }
    options.append(badge.row, banner.row, ...chipFields.rows(kind), color.row, filter.row);
    section.append(enabled.row, options);
    controls.set(kind.id, {
      options,
      state,
      switches: new Map([
        ["enabled", enabled.input],
        ["badge", badge.input],
        ["banner", banner.input],
      ]),
      radios: filter.radios,
      filterHelp: filter.help,
      facets: facets?.boxes ?? new Map(),
      color: color.controls,
    });
    return section;
  }

  /** A tag's key, shown, and its full name for screen readers, which starts with it. */
  function kindName(kind: TagKind, className: string): readonly HTMLElement[] {
    const text = keyText(i18n, kind);
    const label = element("span", className, text.label);
    label.setAttribute("aria-hidden", TRUE);
    return [label, element("span", "tks-vh", text.name)];
  }

  /** A popup row: the tag's name, a link to its tab, then its list filter and kind switch. */
  function kindRow(kind: TagKind): HTMLElement {
    const row = element("div", "tks-kind-row");
    const link = newTabLink(
      doc,
      "tks-kind-link",
      `${deps.allSettingsUrl ?? ""}${tabHash(kind.id)}`,
    );
    link.id = `${prefix}${kind.id}-name`;
    link.setAttribute(OPEN_TAB_ATTRIBUTE, kind.id);
    link.append(...kindName(kind, "tks-tab-label"));
    const filterName = element("span", "tks-vh", i18n.t("options_filter_label"));
    filterName.id = `${prefix}${kind.id}-filter`;
    const { segment, radios } = filterSegment(kind, `${link.id} ${filterName.id}`);
    const enabled = element("input", "tks-toggle");
    enabled.type = "checkbox";
    enabled.setAttribute("role", "switch");
    enabled.setAttribute("aria-labelledby", link.id);
    enabled.setAttribute("data-tks-setting", "enabled");
    enabled.setAttribute("data-tks-for", kind.id);
    const error = fieldError();
    errors.set(errorKey("enabled", kind.id), error);
    errors.set(errorKey("filter", kind.id), error);
    row.append(link, filterName, segment, enabled, error);
    controls.set(kind.id, {
      options: segment,
      state: undefined,
      switches: new Map([["enabled", enabled]]),
      radios,
      filterHelp: undefined,
      facets: new Map(),
      color: undefined,
    });
    return row;
  }

  /** The card of what is ignored in a scope, drawn by `renderScope` from the lists. */
  function scopeCard(of: AllowScope, title: BareMessageKey): ScopeCard {
    const { section, heading } = titledCard(doc, i18n.t(title), `${prefix}allow-${of}`);
    const body = element("div");
    section.append(body);
    return { of, section, title: heading, body };
  }

  const loadError = errorLine(doc, FIELD_ERROR, i18n.t("error_settings_load"));

  // Games, developers and publishers you ignored: each list read once, drawn in every scope
  const allowContext = { doc, i18n, dates, prefix, scopeName };
  const gameSpec: AllowSpec<AppId> = {
    id: "allow",
    list: lists.games,
    parseKey: parseGameKey,
    title: "options_section_allow",
    saveError: "error_allow_list_save",
    loadError: "error_allow_list_load",
    nameOf: (key, entry) => {
      const name = element("a", "tks-allow-name", entry.name);
      name.href = `${STORE_APP_URL}${String(key)}/`;
      return name;
    },
    restored: (_name, of) =>
      of === ALLOW_ALL
        ? i18n.t("notice_marking_restored")
        : i18n.t("notice_marking_restored_kind", { heading: scopeName(of) }),
  };
  const gameSource = createAllowSource(gameSpec, allowContext);
  const creatorSources = CREATOR_ROLES.map((role) =>
    createAllowSource(creatorSpec(role), allowContext)
  );
  const sources: readonly AllowSource[] = [gameSource, ...creatorSources];

  // The fixed tabs, then one tab per kind; `arrange` puts them in the person's tag order
  const tabs = deps.layout === "list"
    ? undefined
    : createTabs({
      doc,
      ids: TAB_IDS,
      idPrefix: prefix,
      label: i18n.t("options_tabs_label"),
      onActivate: show,
      group: { after: LAST_FIXED_TAB, caption: i18n.t("options_tabs_group_tags") },
    });
  const scopes = new Map<AllowScope, ScopeCard>();
  const live = liveRegion(doc, "div");
  // A card that reports while the form mounts speaks once the live region is in the page
  let mounted = false;
  let unsaid: string | undefined;
  // The popup's rows follow the same order as the tabs; the power switch disables them
  const rows = element("fieldset", "tks-kind-rows");
  const rowOf = new Map<KindId, HTMLElement>();
  for (const kind of tabs === undefined ? KINDS : []) {
    const row = kindRow(kind);
    rowOf.set(kind.id, row);
    rows.append(row);
  }
  const built = tabs === undefined ? undefined : tabbedBody(tabs);

  /** The fixed tabs, then a tab per kind with its settings and what is ignored for it. */
  function tabbedBody(tabs: Tabs<TabId>): {
    readonly frame: HTMLElement;
    /** The tags' panels, which the power switch disables; the tabs and fixed panels stay usable. */
    readonly panels: HTMLFieldSetElement;
    readonly picker: HTMLSelectElement;
    readonly allIgnored: ScopeCard;
    readonly order: OrderCard;
    readonly cards: readonly ActionCard[];
    readonly sample: SampleCard | undefined;
  } {
    const general = tabs.panel(GENERAL_TAB);
    // These stand apart from the tags: a style of their own, a heading over the cards and no state
    for (const id of FIXED_TABS) {
      const title = i18n.t(FIXED_TAB_TITLES[id]);
      tabs.tab(id).classList.add("tks-tab-general");
      tabs.tab(id).textContent = title;
      tabs.panel(id).append(element("h2", "tks-panel-title", title));
    }

    for (const kind of KINDS) {
      const state = element("span", "tks-tab-state");
      // The tag's key and its state in words, then the line that describes it, for sighted readers
      const description = element("span", "tks-tab-description", keyDescription(i18n, kind));
      description.setAttribute("aria-hidden", TRUE);
      tabs.tab(kind.id).append(...kindName(kind, "tks-tab-key"), " ", state, description);
      const ignored = scopeCard(kind.id, "options_allow_kind_title");
      scopes.set(kind.id, ignored);
      tabs.panel(kind.id).append(kindCard(kind, state), ignored.section);
    }

    // The cards of buttons, which the root's click listener serves, wherever they sit
    const say = (text: string): void => {
      if (mounted) {
        announce(doc, live, text);
      } else {
        unsaid = text;
      }
    };
    const { backup, store } = deps;

    // General: the sample settings, language, color help, what all tags ignore, the tag order
    const sample = backup === undefined ? undefined : readSample();
    const sampleCard = backup === undefined || sample === undefined
      ? undefined
      : createSampleCard(doc, {
        i18n,
        settings,
        sample,
        files: backup.files,
        idPrefix: prefix,
        announce: say,
      });
    if (sampleCard !== undefined) {
      general.append(sampleCard.section);
    }

    const languageCard = card(i18n.t("options_section_language"), "language");
    const languageField = element("div", "tks-field");
    languageField.setAttribute("data-tks-layout", "stacked");
    const languageLabel = element("label", "tks-field-label", i18n.t("options_language_label"));
    const picker = element("select", "tks-select");
    picker.id = `${prefix}locale`;
    picker.setAttribute("data-tks-setting", "locale");
    languageLabel.htmlFor = picker.id;
    const auto = element("option", "", i18n.t("options_language_auto"));
    auto.value = AUTO_LOCALE;
    picker.append(auto);
    for (const locale of deps.locales) {
      const option = element("option", "", autonym(locale));
      option.value = locale;
      option.lang = languageTag(locale);
      picker.append(option);
    }
    const languageError = fieldError();
    errors.set(errorKey("locale"), languageError);
    languageField.append(
      languageLabel,
      picker,
      element("span", "tks-field-help", i18n.t("options_language_help")),
      languageError,
    );
    languageCard.append(languageField);
    general.append(languageCard);

    const colors = card(i18n.t("options_color_label"), "colors");
    colors.append(colorHelp);
    general.append(colors);

    const allIgnored = scopeCard(ALLOW_ALL, "options_allow_all_title");
    scopes.set(ALLOW_ALL, allIgnored);
    general.append(allIgnored.section);

    const orderError = fieldError();
    errors.set(ORDER_ERROR, orderError);
    const order = createOrderCard(doc, {
      i18n,
      idPrefix: prefix,
      announce: (text) => {
        announce(doc, live, text);
      },
      save: (value, spoken) => {
        if (loadFailed) {
          sync();
        } else {
          void save({ order: value }, ORDER_ERROR, spoken);
        }
      },
      error: orderError,
    });
    general.append(order.section);

    // Backups: the file of the settings and the ignore lists
    const backupCard = backup === undefined ? undefined : createBackupCard(doc, {
      ...backup,
      settings,
      lists,
      i18n,
      logger: deps.logger,
      dates,
      idPrefix: prefix,
      announce: say,
      onRestored: refreshAllowList,
    });
    if (backupCard !== undefined) {
      tabs.panel(BACKUPS_TAB).append(backupCard.section);
    }

    // Data: what this build keeps on the device, and on the page what it never sends
    const data = tabs.panel(DATA_TAB);
    const dataCards: readonly ActionCard[] = store === undefined ? [] : [
      createLookupCard(doc, { i18n, store, idPrefix: prefix, announce: say }),
      createResetCard(doc, {
        i18n,
        settings,
        games: gameSource,
        creators: creatorSources,
        idPrefix: prefix,
        announce: say,
        onCleared: refreshAllowList,
      }),
    ];
    data.append(...dataCards.map((each) => each.section));

    if (context === "page") {
      const privacy = card(i18n.t("options_section_privacy"), "privacy");
      const bullets = element("ul", "tks-privacy");
      const keys: readonly BareMessageKey[] = [
        "options_privacy_no_reports",
        "options_privacy_storage",
        "options_privacy_lookup",
        "options_privacy_nothing_sent",
      ];
      bullets.append(...keys.map((key) => element("li", "", i18n.t(key))));
      const policy = element("p", "tks-privacy-policy");
      policy.append(
        newTabLink(doc, "", PRIVACY_POLICY_URL, i18n.t("options_privacy_policy_link")),
      );
      privacy.append(bullets, policy);
      data.append(privacy);
    }

    const frame = element("div", "tks-tabs");
    const panels = element("fieldset", "tks-panels");
    panels.append(...KIND_IDS.map((id) => tabs.panel(id)));
    frame.append(tabs.list, ...FIXED_TABS.map((id) => tabs.panel(id)), panels);
    const cards = [sampleCard, backupCard, ...dataCards].filter((each) => each !== undefined);
    return { frame, panels, picker, allIgnored, order, cards, sample: sampleCard };
  }

  const footer = element("div", "tks-options-footer");
  if (context === "popup") {
    footer.append(element("p", "", i18n.t("options_privacy_no_reports")));
  }
  footer.append(
    element(
      "p",
      "",
      i18n.t(context === "popup" ? "options_unaffiliated_short" : "options_unaffiliated"),
    ),
  );

  const strip = deps.progress === undefined
    ? undefined
    : createLoadStrip(doc, i18n, deps.progress, { idPrefix: prefix });
  const top: HTMLElement[] = deps.header === undefined ? [] : header(deps.header);
  if (strip !== undefined) {
    top.push(strip.element);
  }
  tabs?.select((await firstTab) ?? GENERAL_TAB);
  root.classList.add("tks-options");
  root.setAttribute("data-tks-context", context);
  root.setAttribute("data-tks-view", deps.layout);
  // Above the tabs, where no tab can hide it
  // The feedback bar goes with the tabs, on the page and in the dialog; the popup has none
  const feedback = built === undefined ? [] : [createFeedbackFooter(doc, i18n)];
  root.replaceChildren(...top, loadError, built?.frame ?? rows, footer, ...feedback, live);
  mounted = true;
  if (unsaid !== undefined) {
    announce(doc, live, unsaid);
  }
  // The links to the settings work from the first frame; other events wait for the reads.
  let ready = false;
  const events = ["change", "input", "click", "keydown", "pointerdown"] as const;
  for (const type of events) {
    root.addEventListener(type, onEvent);
  }

  /** Controls stay off while the load error shows, so no save puts defaults over v1 data. */
  const settingControls = root.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
    `[data-tks-setting], [${PICKER_ATTRIBUTE}]`,
  );
  function allowChanges(allowed: boolean): void {
    for (const control of settingControls) {
      control.disabled = !allowed;
    }
    power.button.disabled = !allowed;
  }

  let current: Settings = DEFAULT_SETTINGS;
  let loadFailed = false;
  try {
    current = parseSettings(await settings.read());
  } catch (problem: unknown) {
    loadFailed = true;
    loadError.textContent = failureText(
      deps,
      new TksError("error_settings_load", {}, { cause: problem }),
    );
    loadError.hidden = false;
    allowChanges(false);
  }

  /** Text the person is still fixing stays as typed; everything else shows what is stored. */
  function syncColor(id: KindId, own: ColorControls, color: HexColor | undefined): void {
    setColorOnce(root, id, color);
    own.reset.hidden = color === undefined;
    if (own.input.getAttribute("aria-invalid") !== TRUE) {
      own.input.value = color ?? "";
      own.picker.value = color ?? DEFAULT_TAG_COLOR;
    }
  }

  /** Names each badge help by the person's chip text, or the catalog's word. */
  function relabel(): void {
    for (const kind of KINDS) {
      const text = chipText(i18n, kind, undefined, ownText(current.kinds, kind.id));
      badgeHelp.get(kind.id)?.replaceChildren(
        i18n.t("options_badges_help", { label: text.label }),
      );
    }
  }

  /** The tag order the tabs and the popup's rows show now. */
  let arranged: readonly KindId[] = KIND_IDS;

  /** Puts the tabs, or the popup's rows, in the person's tag order when it changed. */
  function arrange(): void {
    if (sameList(arranged, current.order)) {
      return;
    }
    arranged = current.order;
    tabs?.order(tabsInOrder(arranged));
    rows.append(...arranged.flatMap((id) => rowOf.get(id) ?? []));
  }

  function sync(): void {
    relabel();
    arrange();
    chipFields.sync(current.kinds);
    for (const [id, own] of controls) {
      const kind = current.kinds[id];
      for (const [field, input] of own.switches) {
        input.checked = kind[field];
      }
      for (const [value, input] of own.radios) {
        input.checked = value === kind.filter;
      }
      if (own.filterHelp !== undefined) {
        own.filterHelp.textContent = i18n.t(FILTER_HELP[kind.filter]);
      }
      for (const [facet, box] of own.facets) {
        box.checked = taggedFacets(kind.tagged).includes(facet);
      }
      if (own.color !== undefined) {
        syncColor(id, own.color, kind.color);
      }
      own.options.disabled = !kind.enabled;
      if (own.state !== undefined) {
        own.state.textContent = i18n.t(kind.enabled ? "options_state_on" : "options_state_off");
        own.state.toggleAttribute("data-tks-on", kind.enabled);
      }
    }
    if (built !== undefined) {
      built.picker.value = current.locale;
      built.order.sync(current.order);
    }
    // Off, the tags' controls stay in place, disabled and dimmed; the tabs and links still work
    power.sync(current.enabled);
    (built?.panels ?? rows).disabled = !current.enabled;
    strip?.power(current.enabled);
  }

  /** The patch for a control's value; an invalid value becomes the default. */
  function patchFor(
    field: Exclude<Field, "color">,
    kind: TagKind | undefined,
    control: HTMLInputElement | HTMLSelectElement,
  ): SettingsPatch | undefined {
    const checked = control instanceof HTMLInputElement && control.checked;
    if (field === "locale") {
      return { locale: v.parse(v.fallback(LocaleSchema, DEFAULT_SETTINGS.locale), control.value) };
    }
    if (kind === undefined) {
      return undefined;
    }
    switch (field) {
      case "enabled":
        return forKind(kind.id, { enabled: checked });
      case "badge":
        return forKind(kind.id, { badge: checked });
      case "banner":
        return forKind(kind.id, { banner: checked });
      case "filter":
        return forKind(kind.id, {
          filter: v.parse(
            v.fallback(v.picklist(LIST_FILTERS), kind.defaults.filter),
            control.value,
          ),
        });
      case "facets": {
        const boxes = controls.get(kind.id)?.facets ?? new Map<FacetId, HTMLInputElement>();
        const facets = [...boxes].filter(([, box]) => box.checked).map(([facet]) => facet);
        // A radio fires `change` only when chosen, so its own value is the one value tagged
        const tagged = readTagged(kind, { facet: control.value, facets });
        return tagged === undefined ? undefined : forKind(kind.id, { tagged });
      }
    }
  }

  /** Marks the color text as a color or not, with the words that say so. */
  function showColorValidity(own: ColorControls, valid: boolean): void {
    own.invalid.hidden = valid;
    own.input.setAttribute("aria-invalid", String(!valid));
  }

  /**
   * Live while typing: the error shows at once, and a color that reads shows on the square and
   * the badge at once (the root's custom property), unsaved. Saving waits for `change`. Text that
   * is no color leaves the square as it was.
   */
  function onColorInput(kind: TagKind, own: ColorControls): void {
    const typed = readTypedColor(own.input.value);
    showColorValidity(own, typed.valid);
    if (typed.valid) {
      setColorOnce(root, kind.id, typed.color);
      own.picker.value = typed.color ?? DEFAULT_TAG_COLOR;
    }
  }

  /**
   * The color square: its value becomes the hex text, which then takes the text's way, live on
   * `input` and saved on `change`. True when the target was a square.
   */
  function onPicker(target: EventTarget | null, commit: boolean): boolean {
    if (!(target instanceof HTMLInputElement)) {
      return false;
    }
    const id = v.safeParse(KindIdSchema, target.getAttribute(PICKER_ATTRIBUTE));
    const own = id.success ? controls.get(id.output)?.color : undefined;
    if (!id.success || own === undefined) {
      return false;
    }
    if (!loadFailed) {
      own.input.value = target.value;
      (commit ? onColorChange : onColorInput)(KIND_BY_ID[id.output], own);
    }
    return true;
  }

  /** The text is committed (Enter or leaving the field): a valid color is saved, normalized. */
  function onColorChange(kind: TagKind, own: ColorControls): void {
    const typed = readTypedColor(own.input.value);
    showColorValidity(own, typed.valid);
    if (typed.valid) {
      void save(forKind(kind.id, { color: typed.color }), errorKey("color", kind.id));
    }
  }

  async function save(
    patch: SettingsPatch,
    key: string,
    spoken = i18n.t("notice_settings_saved"),
  ): Promise<void> {
    const error = errors.get(key);
    try {
      current = await settings.patch(patch);
    } catch (problem: unknown) {
      const text = failureText(deps, new TksError("error_settings_save", {}, { cause: problem }));
      sync();
      if (error !== undefined) {
        error.textContent = text;
        error.hidden = false;
      }
      return;
    }
    sync();
    if (error !== undefined) {
      error.hidden = true;
    }
    announce(doc, live, spoken);
  }

  function onChange(target: EventTarget | null): void {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }
    const field = v.safeParse(FieldSchema, target.getAttribute("data-tks-setting"));
    if (!field.success) {
      return;
    }
    if (loadFailed) {
      sync();
      return;
    }
    const id = v.safeParse(KindIdSchema, target.getAttribute("data-tks-for"));
    const kind = id.success ? KIND_BY_ID[id.output] : undefined;
    if (field.output === "color") {
      const own = kind === undefined ? undefined : controls.get(kind.id)?.color;
      if (kind !== undefined && own !== undefined) {
        onColorChange(kind, own);
      }
      return;
    }
    const patch = patchFor(field.output, kind, target);
    if (patch !== undefined) {
      void save(patch, errorKey(field.output, kind?.id));
    }
  }

  /** The name of a scope: Steam's line for a tag, or all tags. */
  function scopeName(of: AllowScope): string {
    return of === ALLOW_ALL
      ? i18n.t("options_allow_scope_all")
      : i18n.t(KIND_BY_ID[of].messages.heading);
  }

  /** The spec of the developers or the publishers list. */
  function creatorSpec(role: CreatorRole): AllowSpec<CreatorKey> {
    const developer = role === "developer";
    const roleName = i18n.t(developer ? "banner_role_developer" : "banner_role_publisher");
    return {
      id: `allow-${role}s`,
      list: lists.creators[role],
      parseKey: toCreatorKey,
      title: developer ? "options_section_allow_developers" : "options_section_allow_publishers",
      saveError: "error_creator_list_save",
      loadError: "error_creator_list_load",
      nameOf: (_key, entry) => element("span", "tks-allow-name", entry.name),
      restored: (name, of) =>
        of === ALLOW_ALL
          ? i18n.t("notice_creator_restored", { name, role: roleName })
          : i18n.t("notice_creator_restored_kind", {
            name,
            role: roleName,
            heading: scopeName(of),
          }),
    };
  }

  /** One list in a scope: its items, or that it could not be read; nothing when it is empty. */
  function listBlock(source: AllowSource, of: AllowScope): HTMLElement | undefined {
    const caption = i18n.t(source.title);
    if (!source.failed()) {
      return source.group(of, caption, "h4");
    }
    const block = element("div", "tks-allow-group");
    block.append(element("h4", "tks-allow-scope", caption), source.loadError());
    return block;
  }

  /** The note in a tag's card on what all tags ignore, with the way to it in General. */
  function allNote(): HTMLElement | undefined {
    const count = sources.reduce((sum, source) => sum + source.count(ALLOW_ALL), 0);
    if (count === 0) {
      return undefined;
    }
    const note = element("p", "tks-allow-note", i18n.plural("options_allow_all_note", count));
    // A button, not a hash link: in the userscript dialog a hash would change the store's URL
    const show = quietButton(doc, i18n.t("options_allow_all_show"));
    show.setAttribute("data-tks-tab", GENERAL_TAB);
    note.append(" ", show);
    return note;
  }

  /** Draws a scope's card from the last reads: each list that holds items, or the empty state. */
  function renderScope({ of, body }: ScopeCard): void {
    const blocks = sources.flatMap((source) => listBlock(source, of) ?? []);
    const shown: HTMLElement[] = blocks.length === 0
      ? [
        element(
          "p",
          "tks-empty",
          i18n.t(of === ALLOW_ALL ? "options_allow_empty" : "options_allow_empty_kind"),
        ),
      ]
      : blocks;
    const note = of === ALLOW_ALL ? undefined : allNote();
    body.replaceChildren(...shown, ...(note === undefined ? [] : [note]));
  }

  function renderScopes(): void {
    scopes.forEach(renderScope);
  }

  /** Reads each list once, then draws every scope from what was read. */
  async function refreshAllowList(): Promise<void> {
    if (scopes.size === 0) {
      return;
    }
    await Promise.all(sources.map((source) => source.refresh()));
    renderScopes();
  }

  /** The button that stops ignoring an item, once the card is drawn again. */
  function stopButton(body: HTMLElement, list: string | null, key: string | null) {
    return [...body.querySelectorAll<HTMLElement>(`[${RESTORE_ATTRIBUTE}]`)].find((button) =>
      button.getAttribute(LIST_ATTRIBUTE) === list && button.getAttribute(RESTORE_ATTRIBUTE) === key
    );
  }

  /** Stops ignoring an item; focus moves to the next item in the card, else to its title. */
  async function restore(button: HTMLElement): Promise<void> {
    const source = sources.find((each) => each.id === button.getAttribute(LIST_ATTRIBUTE));
    const of = button.getAttribute(SCOPE_ATTRIBUTE);
    const owner = [...scopes.values()].find((each) => each.of === of);
    if (source === undefined || owner === undefined) {
      return;
    }
    const buttons = [...owner.body.querySelectorAll<HTMLElement>(`[${RESTORE_ATTRIBUTE}]`)];
    const at = buttons.indexOf(button);
    const neighbor = buttons[at + 1] ?? buttons[at - 1];
    const spoken = await source.restore(button);
    if (spoken === undefined) {
      return;
    }
    await source.refresh();
    renderScopes();
    const next = neighbor === undefined ? undefined : stopButton(
      owner.body,
      neighbor.getAttribute(LIST_ATTRIBUTE),
      neighbor.getAttribute(RESTORE_ATTRIBUTE),
    );
    (next ?? owner.title).focus();
    announce(doc, live, spoken);
  }

  function onInput(target: EventTarget | null): void {
    if (!(target instanceof HTMLInputElement) || loadFailed) {
      return;
    }
    const id = v.safeParse(KindIdSchema, target.getAttribute("data-tks-for"));
    const field = v.safeParse(FieldSchema, target.getAttribute("data-tks-setting"));
    const own = id.success ? controls.get(id.output)?.color : undefined;
    if (id.success && field.success && field.output === "color" && own !== undefined) {
      onColorInput(KIND_BY_ID[id.output], own);
    }
  }

  /** The Reset button of a color field: clears the color, whatever the text says. */
  function resetColor(button: HTMLElement): void {
    const id = v.safeParse(KindIdSchema, button.getAttribute(COLOR_RESET_ATTRIBUTE));
    const own = id.success ? controls.get(id.output)?.color : undefined;
    if (!id.success || own === undefined || loadFailed) {
      return;
    }
    showColorValidity(own, true);
    own.picker.value = DEFAULT_TAG_COLOR;
    void save(forKind(id.output, { color: undefined }), errorKey("color", id.output)).then(() => {
      own.input.focus();
    });
  }

  async function remember(id: TabId): Promise<void> {
    try {
      await deps.uiState.setTab(id);
    } catch (problem: unknown) {
      // The tab stays on screen; only the memory of it is lost.
      deps.logger.error(new TksError("error_ui_state_save", {}, { cause: problem }));
    }
  }

  /** Shows a tab after the first: remembered, and told to the page. */
  function show(id: TabId): void {
    if (tabs?.select(id) === true) {
      void remember(id);
      deps.onTabChange?.(id);
    }
  }

  /** A popup row or the gear: the page opens the settings, if it can. */
  function onOpen(event: Event): boolean {
    const { target } = event;
    if (event.type !== "click" || !(target instanceof Element) || deps.openSettings === undefined) {
      return false;
    }
    const open = toTabId(
      target.closest(`[${OPEN_TAB_ATTRIBUTE}]`)?.getAttribute(OPEN_TAB_ATTRIBUTE),
    );
    if (open === undefined && target.closest(`[${OPEN_SETTINGS_ATTRIBUTE}]`) === null) {
      return false;
    }
    event.preventDefault();
    deps.openSettings(open);
    return true;
  }

  function onClick(target: EventTarget | null): void {
    if (!(target instanceof Element)) {
      return;
    }
    // Outside the load error's lock, so the way back works when the settings fail to load
    if (goBackButton?.contains(target) === true) {
      deps.goBack?.();
      return;
    }
    // The cards' buttons stay outside the lock too
    if (built?.cards.some((each) => each.handle(target)) === true) {
      return;
    }
    if (power.button.contains(target)) {
      if (!loadFailed) {
        // Each flip reads the state the flip before it saved
        void flips(() => save({ enabled: !current.enabled }, POWER_ERROR));
      }
      return;
    }
    const tab = tabs?.idOf(target);
    if (tab !== undefined) {
      show(tab);
      // Show in General leads to the list it counts
      if (target.closest(`[role=${TAB_ROLE}]`) === null) {
        built?.allIgnored.title.focus();
      }
      return;
    }
    const reset = target.closest<HTMLElement>(`[${COLOR_RESET_ATTRIBUTE}]`);
    if (reset !== null) {
      resetColor(reset);
      return;
    }
    const button = target.closest<HTMLElement>(`[${RESTORE_ATTRIBUTE}]`);
    if (button !== null) {
      void restore(button);
    }
  }

  function onEvent(event: Event): void {
    if (onOpen(event) || !ready) {
      return;
    }
    built?.order.handle(event);
    if (chipFields.handle(event)) {
      return;
    }
    switch (event.type) {
      case "change":
        if (!onPicker(event.target, true)) {
          onChange(event.target);
        }
        break;
      case "input":
        if (!onPicker(event.target, false)) {
          onInput(event.target);
        }
        break;
      case "keydown":
      case "pointerdown":
        break;
      default:
        onClick(event.target);
    }
  }

  sync();
  await refreshAllowList();
  ready = true;
  slot?.addEventListener("click", onEvent);
  const unsubscribe = settings.subscribe((value) => {
    current = parseSettings(value);
    built?.sample?.settingsChanged(current);
    loadFailed = false;
    loadError.hidden = true;
    allowChanges(true);
    sync();
  });

  return {
    refreshAllowList,
    selectTab: show,
    destroy() {
      strip?.stop();
      built?.order.stop();
      tabs?.stop();
      unsubscribe();
      for (const type of events) {
        root.removeEventListener(type, onEvent);
      }
      slot?.removeEventListener("click", onEvent);
      detach(power.element);
      root.replaceChildren();
    },
  };
}
