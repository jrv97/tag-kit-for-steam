import { DEFAULT_LOCALE } from "./catalog";

/** The BCP 47 tag of a catalog locale code: `pt_BR` is `pt-BR`. */
export function languageTag(locale: string): string {
  return locale.replaceAll("_", "-");
}

/** The tag `Intl` formats a catalog locale with: its own when `Intl` has it, else English. */
export function intlLocale(locale: string): string {
  const tag = languageTag(locale);
  return Intl.PluralRules.supportedLocalesOf(tag).length > 0 ? tag : DEFAULT_LOCALE;
}

/** The medium date format of a catalog locale. */
export function dateFormat(locale: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
}
