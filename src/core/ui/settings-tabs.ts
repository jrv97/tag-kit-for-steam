import { readSample } from "../backup/sample";
import { PRIVACY_POLICY_URL } from "../feedback-links";
import { languageTag } from "../i18n/intl";
import type { BareMessageKey } from "../i18n/t";
import { KIND_IDS, type KindId } from "../kinds/id";
import { KINDS } from "../kinds/registry";
import { ALLOW_ALL } from "../settings/allow-data";
import { AUTO_LOCALE } from "../settings/settings";
import type { AllowScopes, ScopeCard } from "./allow-scopes";
import { createBackupCard } from "./backup-card";
import { type ActionCard, titledCard } from "./card-parts";
import type { ChipFields } from "./chip-fields";
import { newTabLink } from "./element";
import { kindCard, kindName } from "./kind-card";
import { colorHelp, type ControlContext, type KindControls } from "./kind-controls";
import { keyDescription } from "./kind-keys";
import { createLookupCard } from "./lookup-card";
import { createOrderCard, type OrderCard } from "./order-card";
import { createResetCard } from "./reset-card";
import { createSampleCard, type SampleCard } from "./sample-card";
import type { SettingsFormDeps } from "./settings-form";
import { errorKey, ORDER_ERROR, type SettingsSave } from "./settings-save";
import {
  BACKUPS_TAB,
  DATA_TAB,
  FIXED_TABS,
  type FixedTabId,
  GENERAL_TAB,
  type TabId,
} from "./tab-id";
import type { Tabs } from "./tabs";

/** ARIA tokens, not copy. */
const TRUE = "true";

/** What names each tab that is no tag's, on the tab and as the heading over its cards. */
const FIXED_TAB_TITLES: Readonly<Record<FixedTabId, BareMessageKey>> = {
  general: "options_tab_general",
  backups: "options_tab_backups",
  data: "options_tab_data",
};

/** What the tabs draw with: the form's deps and the parts the form built for every tab. */
interface TabbedBodyDeps {
  readonly form: Pick<
    SettingsFormDeps,
    "settings" | "lists" | "logger" | "context" | "locales" | "backup" | "store"
  >;
  readonly ctx: ControlContext;
  readonly dates: Intl.DateTimeFormat;
  readonly scopes: AllowScopes;
  readonly chipFields: ChipFields;
  readonly saving: SettingsSave;
  /** Says a card's result once the form is in the page. */
  readonly say: (text: string) => void;
  /** Says a step of the Tag order card at once. */
  readonly speak: (text: string) => void;
}

/** The tabs' frame and what the form syncs and routes events to. */
interface TabbedBody {
  readonly frame: HTMLElement;
  /** The tags' panels, which the power switch disables; the tabs and fixed panels stay usable. */
  readonly panels: HTMLFieldSetElement;
  readonly picker: HTMLSelectElement;
  readonly allIgnored: ScopeCard;
  readonly order: OrderCard;
  readonly cards: readonly ActionCard[];
  readonly sample: SampleCard | undefined;
  /** Each tag's controls, in its tab's card. */
  readonly controls: ReadonlyMap<KindId, KindControls>;
}

/** The locale's name in its own language, or the code when `Intl` does not know it. */
function autonym(locale: string): string {
  const tag = languageTag(locale);
  try {
    return new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? locale;
  } catch {
    return locale;
  }
}

/** The fixed tabs, then a tab per kind with its settings and what is ignored for it. */
export function tabbedBody(tabs: Tabs<TabId>, deps: TabbedBodyDeps): TabbedBody {
  const { form, ctx, scopes, chipFields, saving, say } = deps;
  const { doc, element, i18n, prefix } = ctx;
  const { settings, lists, backup, store } = form;

  function card(title: string, id: string): HTMLElement {
    return titledCard(doc, title, prefix + id).section;
  }

  const general = tabs.panel(GENERAL_TAB);
  // These stand apart from the tags: a style of their own, a heading over the cards and no state
  for (const id of FIXED_TABS) {
    const title = i18n.t(FIXED_TAB_TITLES[id]);
    tabs.tab(id).classList.add("tks-tab-general");
    tabs.tab(id).textContent = title;
    tabs.panel(id).append(element("h2", "tks-panel-title", title));
  }

  const controls = new Map<KindId, KindControls>();
  for (const kind of KINDS) {
    const state = element("span", "tks-tab-state");
    // The tag's key and its state in words, then the line that describes it, for sighted readers
    const description = element("span", "tks-tab-description", keyDescription(i18n, kind));
    description.setAttribute("aria-hidden", TRUE);
    tabs.tab(kind.id).append(...kindName(ctx, kind, "tks-tab-key"), " ", state, description);
    const ignored = scopes.card(kind.id, "options_allow_kind_title");
    const drawn = kindCard(ctx, kind, {
      state,
      chipRows: chipFields.rows(kind),
      short: form.context === "popup",
    });
    controls.set(kind.id, drawn.controls);
    tabs.panel(kind.id).append(drawn.node, ignored.section);
  }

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
  for (const locale of form.locales) {
    const option = element("option", "", autonym(locale));
    option.value = locale;
    option.lang = languageTag(locale);
    picker.append(option);
  }
  languageField.append(
    languageLabel,
    picker,
    element("span", "tks-field-help", i18n.t("options_language_help")),
    saving.fieldError(errorKey("locale")),
  );
  languageCard.append(languageField);
  general.append(languageCard);

  const colors = card(i18n.t("options_color_label"), "colors");
  colors.append(colorHelp(ctx));
  general.append(colors);

  const allIgnored = scopes.card(ALLOW_ALL, "options_allow_all_title");
  general.append(allIgnored.section);

  const order = createOrderCard(doc, {
    i18n,
    idPrefix: prefix,
    announce: deps.speak,
    save: (value, spoken) => {
      void saving.save({ order: value }, ORDER_ERROR, spoken);
    },
    error: saving.fieldError(ORDER_ERROR),
  });
  general.append(order.section);

  // Backups: the file of the settings and the ignore lists
  const backupCard = backup === undefined ? undefined : createBackupCard(doc, {
    ...backup,
    settings,
    lists,
    i18n,
    logger: form.logger,
    dates: deps.dates,
    idPrefix: prefix,
    announce: say,
    onRestored: () => scopes.refresh(),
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
      games: scopes.games,
      creators: scopes.creators,
      idPrefix: prefix,
      announce: say,
      onCleared: () => scopes.refresh(),
    }),
  ];
  data.append(...dataCards.map((each) => each.section));

  if (form.context === "page") {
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
  return { frame, panels, picker, allIgnored, order, cards, sample: sampleCard, controls };
}
