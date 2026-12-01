import { DEFAULT_LOCALE } from "./catalog";

/** The BCP 47 tag of a catalog locale code: `pt_BR` is `pt-BR`. */
export function languageTag(locale: string): string {
  return locale.replaceAll("_", "-");
}

/**
 * The tag `Intl` formats a catalog locale with: its own when `Intl` has it, else English. Plural
 * rules stand in for every `Intl` service, since browsers ship one set of locale data for all.
 */
export function intlLocale(locale: string): string {
  const tag = languageTag(locale);
  return Intl.PluralRules.supportedLocalesOf(tag).length > 0 ? tag : DEFAULT_LOCALE;
}

/** The "A, B and C" list format of a catalog locale. */
export function listFormat(locale: string): Intl.ListFormat {
  return new Intl.ListFormat(intlLocale(locale), { type: "conjunction" });
}

/** The medium date format of a catalog locale. */
export function dateFormat(locale: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
}
