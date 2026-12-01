import type { BareMessageKey } from "../i18n/t";
import { facetOf } from "../kinds/facets";
import type { FacetDefinition, FacetId, TagKind } from "../kinds/kind";
import { pvpCategoryMessage } from "../kinds/pvp";
import { KIND_BY_ID } from "../kinds/registry";
import type { AnyDisclosed } from "../kinds/verdicts";
import type { MessageCatalog } from "../ports";
import type { NotesMarkup } from "./notes";

/** One line of a kind's entry in the hover card or the banner, below its heading. */
export type KindDetail =
  /** Catalog copy: Steam's own words. */
  | { readonly kind: "message"; readonly key: BareMessageKey; }
  /** The developer's short text, set verbatim. */
  | { readonly kind: "text"; readonly text: string; }
  /** The developer's long text, plain or in Steam's BBCode, and clamped. */
  | { readonly kind: "quote"; readonly text: string; readonly markup: NotesMarkup; }
  /** A catalog label followed by the developer's text. */
  | { readonly kind: "labeled"; readonly key: BareMessageKey; readonly text: string; }
  /** A catalog line holding a date, given in Unix seconds and formatted by the surface. */
  | { readonly kind: "dated"; readonly key: DateMessageKey; readonly time: number; };

/** The catalog lines that hold a date as `$date$`. */
type DateMessageKey = "kind_earlyaccess_released" | "kind_earlyaccess_updated";

const message = (key: BareMessageKey): KindDetail => ({ kind: "message", key });
const text = (value: string): KindDetail => ({ kind: "text", text: value });
const quote = (value: string, markup: NotesMarkup): KindDetail => ({
  kind: "quote",
  text: value,
  markup,
});
const labeled = (key: BareMessageKey, value: string): KindDetail => ({
  kind: "labeled",
  key,
  text: value,
});

/** A line for the date when there is one. */
function dated(key: DateMessageKey, time: number | undefined): readonly KindDetail[] {
  return time === undefined ? [] : [{ kind: "dated", key, time }];
}

function present(value: string | undefined): value is string {
  return value !== undefined && value !== "";
}

/** A line for the name when there is one. */
function named(name: string | undefined): readonly KindDetail[] {
  return present(name) ? [text(name)] : [];
}

/** The lines a surface shows under a disclosed kind's heading. A new kind adds a case here. */
export function kindDetails(verdict: AnyDisclosed): readonly KindDetail[] {
  switch (verdict.kind) {
    case "ai":
      return [
        quote(verdict.notes, "plain"),
        ...(present(verdict.service) ? [labeled("badge_card_service_label", verdict.service)] : []),
      ];
    case "kernel":
      return [
        ...named(verdict.name),
        ...(verdict.uninstallsCompletely ? [] : [message("kind_kernel_uninstall")]),
        ...(verdict.bootProtection === undefined ? [] : [message("kind_kernel_boot")]),
      ];
    case "anticheat":
      return named(verdict.name);
    case "drm":
      return [text(verdict.text), ...named(verdict.activationLimit)];
    case "account":
      return [text(verdict.text), ...(verdict.linksToSteam ? [message("kind_account_links")] : [])];
    case "eula":
      return verdict.items.map((item) => text(item.name));
    case "pvp":
      return verdict.categoryIds.flatMap((id) => {
        const key = pvpCategoryMessage(id);
        return key === undefined ? [] : [message(key)];
      });
    case "iap":
      // The heading is Steam's category name, and the category says nothing more.
      return [];
    case "deck":
    case "machine":
      return facetLines(verdict);
    case "family":
      // The derived value in our words, qualified by the kind's source line (ADR 0016, amended).
      return verdict.facet === "unsupported"
        ? [message("kind_family_unsupported_line")]
        : facetLines(verdict);
    case "earlyaccess":
      // The developer's note in its BBCode, then the release date, then the latest update.
      return [
        ...(present(verdict.note) ? [quote(verdict.note, "bbcode")] : []),
        ...dated("kind_earlyaccess_released", verdict.released),
        ...dated("kind_earlyaccess_updated", verdict.updated),
      ];
  }
}

/** Steam's word for the value a verdict reports, as its one line. */
function facetLines(verdict: AnyDisclosed): readonly KindDetail[] {
  const facet = facetOf(verdict);
  return facet === undefined ? [] : [message(facet.word)];
}

/** Whether Valve, not the developer, states the fact a verdict reports. */
export function fromValve(verdict: AnyDisclosed): boolean {
  return KIND_BY_ID[verdict.kind].source === "valve";
}

/** The line under the heading of a full game's verdict shown for its demo, by who states it. */
export function fullGameLine(verdict: AnyDisclosed): BareMessageKey {
  return fromValve(verdict) ? "kind_full_game_valve" : "kind_full_game";
}

/** The hover card's line naming who states a verdict's fact: the developer, or Valve's source. */
export function sourceLine(verdict: AnyDisclosed): BareMessageKey {
  const kind = KIND_BY_ID[verdict.kind];
  return kind.source === "valve"
    ? kind.messages.source ?? "badge_card_valve"
    : "badge_card_declared";
}

/** A chip's visible text, and the accessible name that starts with it. */
export interface ChipText {
  readonly label: string;
  readonly name: string;
}

/**
 * A kind's chip, or its value's: the person's text (`own`) or the catalog's word, with Steam's
 * word for a value after it unless the value has a chip of its own, which the text replaces. The
 * name is the visible text, then Steam's words: the heading, or a value's word that names the kind
 * by itself; said once when they match (PvP). Label in name, WCAG 2.5.3 (ADR 0017).
 */
export function chipText(
  i18n: MessageCatalog,
  kind: TagKind,
  facet: FacetDefinition<FacetId> | undefined,
  own: string | undefined,
): ChipText {
  const { messages } = kind;
  const word = own ?? i18n.t(messages.chip);
  const label = facet === undefined
    ? word
    : facet.chip === undefined
    ? i18n.t("kind_facet_chip", { chip: word, value: i18n.t(facet.word) })
    : own ?? i18n.t(facet.chip);
  const steam = i18n.t(facet?.chip === undefined ? messages.heading : facet.word);
  return {
    label,
    name: label === steam ? label : i18n.t("kind_chip_name", { chip: label, heading: steam }),
  };
}

/**
 * What names a kind's value, given the kind's heading: the value's word after it, or the word
 * alone when it names the kind by itself (a value with a chip of its own).
 */
export function facetName(
  i18n: MessageCatalog,
  heading: string,
  facet: FacetDefinition<FacetId>,
): string {
  const value = i18n.t(facet.word);
  return facet.chip === undefined ? i18n.t("kind_facet_name", { heading, value }) : value;
}

/**
 * What names a disclosed kind's entry where no line follows its heading (the banner, the package
 * summary, the "+N" chip's name): Steam's heading, or for a kind with facets the value's name.
 */
export function entryName(i18n: MessageCatalog, verdict: AnyDisclosed): string {
  const heading = i18n.t(KIND_BY_ID[verdict.kind].messages.heading);
  const facet = facetOf(verdict);
  return facet === undefined ? heading : facetName(i18n, heading, facet);
}
