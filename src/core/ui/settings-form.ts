import * as v from "valibot";
import { detach } from "../dom";
import { TksError } from "../errors";
import { dateFormat } from "../i18n/intl";
import type { IgnoreLists } from "../ignored";
import { KIND_IDS, type KindId } from "../kinds/id";
import { KIND_BY_ID, KINDS } from "../kinds/registry";
import { sameList } from "../lists";
import type { Logger } from "../log";
import type { KeyValueStore, MessageCatalog } from "../ports";
import type { ProgressSource } from "../progress";
import { createSerial } from "../serial";
import type { StoredSettings } from "../settings/settings-source";
import { createAllowScopes } from "./allow-scopes";
import { RESTORE_ATTRIBUTE } from "./allow-view";
import { announce, liveRegion } from "./announce";
import type { BackupCardDeps } from "./backup-card";
import { createChipFields } from "./chip-fields";
import { elementFactory } from "./element";
import { createFeedbackFooter } from "./feedback-footer";
import { kindRow, OPEN_TAB_ATTRIBUTE } from "./kind-card";
import {
  checkColor,
  clearColor,
  COLOR_RESET_ATTRIBUTE,
  type ColorControls,
  type ControlContext,
  FieldSchema,
  forKind,
  type KindControls,
  KindIdSchema,
  patchFor,
  PICKER_ATTRIBUTE,
  previewColor,
  syncKind,
} from "./kind-controls";
import { createLoadStrip } from "./load-strip";
import { createPowerSwitch } from "./power-switch";
import { OPEN_SETTINGS_ATTRIBUTE, type SettingsHeader, settingsHeader } from "./settings-header";
import { createSettingsSave, errorKey, POWER_ERROR } from "./settings-save";
import { tabbedBody } from "./settings-tabs";
import { adoptStyles, SETTINGS_CSS, TOKENS_CSS } from "./styles";
import { GENERAL_TAB, LAST_FIXED_TAB, TAB_IDS, type TabId, tabsInOrder, toTabId } from "./tab-id";
import { createTabs } from "./tabs";
import type { UiState } from "./ui-state";

/** The full options page, or the compact toolbar popup and userscript dialog. */
export type SettingsContext = "page" | "popup";

/** Tabs with every setting, or a row per tag with its name, list filter and kind switch. */
type SettingsLayout = "tabs" | "list";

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

/** An ARIA token, not copy. */
const TAB_ROLE = "tab";

let mounts = 0;

/**
 * Mounts the settings and the ignore lists into `root` as tabs: General, then one per tag. Each
 * change is a patch of the stored settings, applied at once. One delegated listener per event
 * type on the root serves every control (rule 13); the tab list holds the one for tab keys.
 */
export async function mountSettingsForm(
  root: HTMLElement,
  deps: SettingsFormDeps,
): Promise<SettingsForm> {
  const { i18n, settings, context } = deps;
  const doc = root.ownerDocument;
  mounts += 1;
  const prefix = `tks-${String(mounts)}-`;
  const dates = dateFormat(i18n.locale);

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
  const live = liveRegion(doc, "div");
  const speak = (text: string): void => {
    announce(doc, live, text);
  };
  // A card that reports while the form mounts speaks once the live region is in the page
  let mounted = false;
  let unsaid: string | undefined;
  const say = (text: string): void => {
    if (mounted) {
      speak(text);
    } else {
      unsaid = text;
    }
  };

  const saving = createSettingsSave({
    doc,
    i18n,
    logger: deps.logger,
    settings,
    sync,
    announce: speak,
  });
  const ctx: ControlContext = {
    doc,
    element,
    i18n,
    prefix,
    error: (...keys) => saving.fieldError(...keys),
  };

  // In the header, before the gear; or in the host's slot when the host titles the form
  const power = createPowerSwitch(doc, i18n);
  const flips = createSerial();
  power.element.append(saving.fieldError(POWER_ERROR));
  // A host's slot sits outside the root, so it hears its own clicks once the form is ready
  const slot = deps.header === undefined ? deps.powerSlot : undefined;
  slot?.append(power.element);

  /** Each tag's chip text fields and the preview of its chips, in its card. */
  const chipFields = createChipFields({
    doc,
    i18n,
    idPrefix: prefix,
    error: (field, id) => saving.fieldError(errorKey(field, id)),
    save: (patch, field, id) => saving.save(patch, errorKey(field, id)),
  });

  const scopes = createAllowScopes({
    doc,
    i18n,
    dates,
    prefix,
    lists: deps.lists,
    announce: speak,
  });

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
  // The popup's rows follow the same order as the tabs; the power switch disables them
  const rows = element("fieldset", "tks-kind-rows");
  const rowOf = new Map(
    tabs === undefined
      ? KINDS.map((kind) => [kind.id, kindRow(ctx, kind, deps.allSettingsUrl)] as const)
      : [],
  );
  rows.append(...[...rowOf.values()].map((each) => each.node));
  const built = tabs === undefined
    ? undefined
    : tabbedBody(tabs, { form: deps, ctx, dates, scopes, chipFields, saving, say, speak });
  /** Each tag's controls: in its tab's card, or in its popup row. */
  const controls: ReadonlyMap<KindId, KindControls> = built?.controls
    ?? new Map([...rowOf].map(([id, each]) => [id, each.controls]));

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
  const header = deps.header === undefined ? undefined : settingsHeader(deps.header, {
    doc,
    i18n,
    prefix,
    power: power.element,
    allSettingsUrl: deps.allSettingsUrl,
    goBack: deps.goBack !== undefined,
  });
  const top: HTMLElement[] = [...(header?.nodes ?? [])];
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
  root.replaceChildren(...top, saving.loadError, built?.frame ?? rows, footer, ...feedback, live);
  mounted = true;
  if (unsaid !== undefined) {
    speak(unsaid);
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

  if (!(await saving.load())) {
    allowChanges(false);
  }

  /** The tag order the tabs and the popup's rows show now. */
  let arranged: readonly KindId[] = KIND_IDS;

  /** Puts the tabs, or the popup's rows, in the person's tag order when it changed. */
  function arrange(order: readonly KindId[]): void {
    if (sameList(arranged, order)) {
      return;
    }
    arranged = order;
    tabs?.order(tabsInOrder(arranged));
    rows.append(...arranged.flatMap((id) => rowOf.get(id)?.node ?? []));
  }

  function sync(): void {
    const current = saving.current();
    arrange(current.order);
    chipFields.sync(current.kinds);
    for (const [id, own] of controls) {
      syncKind(root, i18n, id, own, current.kinds);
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
    if (!saving.failed()) {
      own.input.value = target.value;
      if (commit) {
        commitColor(id.output, own);
      } else {
        previewColor(root, id.output, own);
      }
    }
    return true;
  }

  /** The text is committed (Enter or leaving the field): a valid color is saved, normalized. */
  function commitColor(id: KindId, own: ColorControls): void {
    const typed = checkColor(own);
    if (typed.valid) {
      void saving.save(forKind(id, { color: typed.color }), errorKey("color", id));
    }
  }

  function onChange(target: EventTarget | null): void {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }
    const field = v.safeParse(FieldSchema, target.getAttribute("data-tks-setting"));
    if (!field.success) {
      return;
    }
    if (saving.failed()) {
      sync();
      return;
    }
    const id = v.safeParse(KindIdSchema, target.getAttribute("data-tks-for"));
    const kind = id.success ? KIND_BY_ID[id.output] : undefined;
    if (field.output === "color") {
      const own = kind === undefined ? undefined : controls.get(kind.id)?.color;
      if (kind !== undefined && own !== undefined) {
        commitColor(kind.id, own);
      }
      return;
    }
    const patch = patchFor(field.output, kind, target, controls);
    if (patch !== undefined) {
      void saving.save(patch, errorKey(field.output, kind?.id));
    }
  }

  function onInput(target: EventTarget | null): void {
    if (!(target instanceof HTMLInputElement) || saving.failed()) {
      return;
    }
    const id = v.safeParse(KindIdSchema, target.getAttribute("data-tks-for"));
    const field = v.safeParse(FieldSchema, target.getAttribute("data-tks-setting"));
    const own = id.success ? controls.get(id.output)?.color : undefined;
    if (id.success && field.success && field.output === "color" && own !== undefined) {
      previewColor(root, id.output, own);
    }
  }

  /** The Reset button of a color field: clears the color, whatever the text says. */
  function resetColor(button: HTMLElement): void {
    const id = v.safeParse(KindIdSchema, button.getAttribute(COLOR_RESET_ATTRIBUTE));
    const own = id.success ? controls.get(id.output)?.color : undefined;
    if (!id.success || own === undefined || saving.failed()) {
      return;
    }
    clearColor(own);
    void saving.save(forKind(id.output, { color: undefined }), errorKey("color", id.output))
      .then(() => {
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
    if (header?.goBack?.contains(target) === true) {
      deps.goBack?.();
      return;
    }
    // The cards' buttons stay outside the lock too
    if (built?.cards.some((each) => each.handle(target)) === true) {
      return;
    }
    if (power.button.contains(target)) {
      // Each flip reads the state the flip before it saved
      void flips(() => saving.save({ enabled: !saving.current().enabled }, POWER_ERROR));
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
      void scopes.restore(button);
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
  await scopes.refresh();
  ready = true;
  slot?.addEventListener("click", onEvent);
  const unsubscribe = settings.subscribe((value) => {
    saving.receive(value);
    built?.sample?.settingsChanged(saving.current());
    allowChanges(true);
    sync();
  });

  return {
    refreshAllowList: () => scopes.refresh(),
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
