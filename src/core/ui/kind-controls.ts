import * as v from "valibot";
import type { BareMessageKey } from "../i18n/t";
import { type HexColor, readTypedColor, type TypedColor } from "../kinds/color";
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
import { KIND_BY_ID } from "../kinds/registry";
import type { MessageCatalog } from "../ports";
import { DEFAULT_SETTINGS, LocaleSchema, type SettingsPatch } from "../settings/settings";
import { ownText } from "./badge";
import { type ElementFactory, errorLine, FIELD_ERROR, quietButton, TRUE } from "./element";
import { facetChoiceKey } from "./facet-choices";
import { KIND_ATTRIBUTE, setColorOnce } from "./kind-attributes";
import { chipText } from "./kind-details";

/** What a control changes, named in its `data-tks-setting`. A kind's control names its kind. */
const FIELDS = ["enabled", "badge", "banner", "filter", "facets", "color", "locale"] as const;
type Field = (typeof FIELDS)[number];
export const FieldSchema = v.picklist(FIELDS);
export const KindIdSchema = v.picklist(KIND_IDS);

/** The switches of a kind, which `data-tks-setting` names as the kind setting they flip. */
type SwitchField = "enabled" | "badge" | "banner";

/** The error key of the Tag order card, which holds no `data-tks-setting` control. */
export const ORDER_ERROR = "order";
/** The error key of the power switch, a button outside the delegated `change` path. */
export const POWER_ERROR = "power";

/** The key a save names its error line by: the field, after its kind for a kind's field. */
export function errorKey(field: string, kind?: KindId): string {
  return kind === undefined ? field : `${kind}:${field}`;
}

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
export const PICKER_ATTRIBUTE = "data-tks-picker";
/** The default violet, accent 400 of tokens.css, which the square shows while no color is set. */
export const DEFAULT_TAG_COLOR = "#8f73f3";

/** The controls of one kind's color field. */
export interface ColorControls {
  readonly input: HTMLInputElement;
  /** The color square, the browser's own picker; the hex text stays the readout. */
  readonly picker: HTMLInputElement;
  /** Shown only while a color is set. */
  readonly reset: HTMLButtonElement;
  /** Names the text as no hex color; shown while the text is invalid. */
  readonly invalid: HTMLElement;
}

/** The controls of one kind, which `syncKind` sets from the stored settings. */
export interface KindControls {
  /** What the kind switch turns off: a fieldset that stays in place, disabled and dimmed. */
  readonly options: HTMLFieldSetElement;
  /** The on or off cue on the kind's tab; a popup row has none. */
  readonly state: HTMLElement | undefined;
  readonly switches: ReadonlyMap<SwitchField, HTMLInputElement>;
  readonly radios: ReadonlyMap<ListFilter, HTMLInputElement>;
  readonly filterHelp: HTMLElement | undefined;
  /** The help under the badge switch, which names the tag's chip as it shows; a row has none. */
  readonly badgeHelp: HTMLElement | undefined;
  /** One radio or checkbox per value a kind with facets can tag; empty for the other kinds. */
  readonly facets: ReadonlyMap<FacetId, HTMLInputElement>;
  /** Absent where the form has no color fields. */
  readonly color: ColorControls | undefined;
}

/** What the controls of a form draw with. */
export interface ControlContext {
  readonly doc: Document;
  readonly element: ElementFactory;
  readonly i18n: MessageCatalog;
  /** Starts every id, so two forms on one page never share one. */
  readonly prefix: string;
  /** A hidden line that says a save failed, filed under each error key a save can name. */
  readonly error: (...keys: readonly string[]) => HTMLElement;
}

export function switchField(
  { element, i18n, error }: ControlContext,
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
  const helpText = element("span", "tks-field-help", help);
  row.append(
    element("span", "tks-field-label", i18n.t(label)),
    input,
    helpText,
    error(errorKey(field, kind)),
  );
  return { row, input, help: helpText };
}

/** Show, Dim and Hide: a fieldset of radios, labelled by the elements `labelledBy` names. */
export function filterSegment(
  { element, i18n, prefix }: ControlContext,
  kind: TagKind,
  labelledBy: string,
): {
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
export function filterField(ctx: ControlContext, kind: TagKind): {
  readonly row: HTMLElement;
  readonly radios: ReadonlyMap<ListFilter, HTMLInputElement>;
  readonly help: HTMLElement;
} {
  const { element, i18n, prefix } = ctx;
  const row = element("div", "tks-field");
  row.setAttribute("data-tks-layout", "stacked");
  const label = element("span", "tks-field-label", i18n.t("options_filter_label"));
  label.id = `${prefix}${kind.id}-filter`;
  const { segment, radios } = filterSegment(ctx, kind, label.id);
  const help = element("span", "tks-field-help");
  row.append(label, segment, help, ctx.error(errorKey("filter", kind.id)));
  return { row, radios, help };
}

/**
 * The values a kind tags: a labelled fieldset with a control per value, in Steam's words. A kind
 * that tags one value gets radios, one that tags many gets checkboxes.
 */
export function facetsField(
  { element, i18n, prefix, error }: ControlContext,
  kind: TagKind,
  facets: readonly FacetDefinition<FacetId>[],
): {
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
  row.append(
    label,
    group,
    element("span", "tks-field-help", i18n.t(control.help)),
    error(errorKey("facets", kind.id)),
  );
  return { row, boxes };
}

function colorHelpId(prefix: string): string {
  return `${prefix}color-help`;
}

/** The full color help, once in General; every color field points at it. */
export function colorHelp({ element, i18n, prefix }: ControlContext): HTMLElement {
  const help = element("p", "tks-field-help", i18n.t("options_color_help"));
  help.id = colorHelpId(prefix);
  return help;
}

/**
 * A tag's color field: a color square that opens the browser's own picker, a text box for the
 * hex code, and Reset. The square and the words are redundant on purpose, so the color is never
 * the only cue, and the two stay in step both ways.
 */
export function colorField({ doc, element, i18n, prefix, error }: ControlContext, kind: TagKind): {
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
  input.setAttribute("aria-describedby", [colorHelpId(prefix), invalid.id].join(" "));
  row.append(label, entry, help, invalid, error(errorKey("color", kind.id)));
  return { row, controls: { input, picker, reset, invalid } };
}

/** Text the person is still fixing stays as typed; everything else shows what is stored. */
function syncColor(
  root: HTMLElement,
  id: KindId,
  own: ColorControls,
  color: HexColor | undefined,
): void {
  setColorOnce(root, id, color);
  own.reset.hidden = color === undefined;
  if (own.input.getAttribute("aria-invalid") !== TRUE) {
    own.input.value = color ?? "";
    own.picker.value = color ?? DEFAULT_TAG_COLOR;
  }
}

/** Sets one kind's controls from the stored settings of every kind. */
export function syncKind(
  root: HTMLElement,
  i18n: MessageCatalog,
  id: KindId,
  own: KindControls,
  kinds: Readonly<Record<KindId, KindSettings>>,
): void {
  const kind = kinds[id];
  // Names the chip by the person's own text, or the catalog's word
  if (own.badgeHelp !== undefined) {
    const text = chipText(i18n, KIND_BY_ID[id], undefined, ownText(kinds, id));
    own.badgeHelp.replaceChildren(i18n.t("options_badges_help", { label: text.label }));
  }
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
    syncColor(root, id, own.color, kind.color);
  }
  own.options.disabled = !kind.enabled;
  if (own.state !== undefined) {
    own.state.textContent = i18n.t(kind.enabled ? "options_state_on" : "options_state_off");
    own.state.toggleAttribute("data-tks-on", kind.enabled);
  }
}

/** The patch that sets some fields of one kind. */
export function forKind(id: KindId, settings: Partial<KindSettings>): SettingsPatch {
  return { kinds: { [id]: settings } };
}

/** The patch for a control's value; an invalid value becomes the default. */
export function patchFor(
  field: Exclude<Field, "color">,
  kind: TagKind | undefined,
  control: HTMLInputElement | HTMLSelectElement,
  facets: KindControls["facets"] | undefined,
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
      const picked = [...(facets ?? [])].filter(([, box]) => box.checked).map(([facet]) => facet);
      // A radio fires `change` only when chosen, so its own value is the one value tagged
      const tagged = readTagged(kind, { facet: control.value, facets: picked });
      return tagged === undefined ? undefined : forKind(kind.id, { tagged });
    }
  }
}

/** Marks the color text as a color or not, with the words that say so. */
function showColorValidity(own: ColorControls, valid: boolean): void {
  own.invalid.hidden = valid;
  own.input.setAttribute("aria-invalid", String(!valid));
}

/** Reads the color text and marks it as a color or not. */
function checkColor(own: ColorControls): TypedColor {
  const typed = readTypedColor(own.input.value);
  showColorValidity(own, typed.valid);
  return typed;
}

/**
 * Live while typing: the error shows at once, and a color that reads shows on the square and
 * the badge at once (the root's custom property), unsaved. Saving waits for `change`. Text that
 * is no color leaves the square as it was.
 */
function previewColor(root: HTMLElement, id: KindId, own: ColorControls): void {
  const typed = checkColor(own);
  if (typed.valid) {
    setColorOnce(root, id, typed.color);
    own.picker.value = typed.color ?? DEFAULT_TAG_COLOR;
  }
}

/** Puts a color field back to no color before the reset saves: valid, on the default violet. */
function clearColor(own: ColorControls): void {
  showColorValidity(own, true);
  own.picker.value = DEFAULT_TAG_COLOR;
}

/** What the color fields need from the form around them. */
export interface ColorFieldsDeps {
  /** Takes a previewed color as its custom property. */
  readonly root: HTMLElement;
  readonly controls: ReadonlyMap<KindId, KindControls>;
  /** Whether the stored settings could not be read; the fields change nothing then. */
  readonly failed: () => boolean;
  /** Stores a patch; the form syncs the fields once it is stored or has failed. */
  readonly save: (patch: SettingsPatch, key: string) => Promise<void>;
}

export interface ColorFields {
  /** Serves an `input`, `change` or `click` the form's root heard; true when it was one of ours. */
  handle(event: Event): boolean;
}

/**
 * The events of the color fields: the square and the hex text preview on `input` and save on
 * `change`, and Reset clears the color. The form's one listener per event type hands them over.
 */
export function createColorFields(deps: ColorFieldsDeps): ColorFields {
  const { root, controls, failed, save } = deps;

  /** The kind an element names in `attribute`, with its color controls. */
  function colorOf(node: Element, attribute: string) {
    const id = v.safeParse(KindIdSchema, node.getAttribute(attribute));
    const own = id.success ? controls.get(id.output)?.color : undefined;
    return id.success && own !== undefined ? { id: id.output, own } : undefined;
  }

  /** Previews the text, or once committed (Enter or leaving it) saves a valid color, normalized. */
  function take(id: KindId, own: ColorControls, commits: boolean): void {
    if (!commits) {
      previewColor(root, id, own);
      return;
    }
    const typed = checkColor(own);
    if (typed.valid) {
      void save(forKind(id, { color: typed.color }), errorKey("color", id));
    }
  }

  /** The square or the hex text, on `input` or `change`; true when it was a color field's. */
  function edit(target: HTMLInputElement, commits: boolean): boolean {
    // The square's value becomes the hex text, which then takes the text's way
    const picked = colorOf(target, PICKER_ATTRIBUTE);
    if (picked !== undefined) {
      if (!failed()) {
        picked.own.input.value = target.value;
        take(picked.id, picked.own, commits);
      }
      return true;
    }
    if (target.getAttribute("data-tks-setting") !== "color") {
      return false;
    }
    // While the settings cannot be read, a change goes on to the form, which syncs the text back
    if (failed()) {
      return !commits;
    }
    const typed = colorOf(target, "data-tks-for");
    if (typed !== undefined) {
      take(typed.id, typed.own, commits);
    }
    return true;
  }

  /** The Reset button of a color field: clears the color, whatever the text says. */
  function reset(button: Element): void {
    const found = colorOf(button, COLOR_RESET_ATTRIBUTE);
    if (found === undefined || failed()) {
      return;
    }
    clearColor(found.own);
    void save(forKind(found.id, { color: undefined }), errorKey("color", found.id)).then(() => {
      found.own.input.focus();
    });
  }

  return {
    handle(event) {
      const { target } = event;
      if (event.type === "click") {
        const button = target instanceof Element
          ? target.closest(`[${COLOR_RESET_ATTRIBUTE}]`)
          : null;
        if (button !== null) {
          reset(button);
        }
        return button !== null;
      }
      const edits = event.type === "input" || event.type === "change";
      return edits && target instanceof HTMLInputElement && edit(target, event.type === "change");
    },
  };
}
