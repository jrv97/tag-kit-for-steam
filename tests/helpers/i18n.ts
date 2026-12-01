import { createI18n, type I18n } from "../../src/core/i18n/t";
import en from "../../src/locales/en/messages.json";
import es from "../../src/locales/es/messages.json";

/** The shipped English catalog, as the UI renderers see it. */
export function englishI18n(): I18n {
  return createI18n({ en }, "en");
}

/** The shipped Spanish catalog, for a page that follows a stored language. */
export function spanishI18n(): I18n {
  return createI18n({ en, es }, "es");
}
