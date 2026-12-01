import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE } from "./catalog";
import { dateFormat } from "./intl";

describe("dateFormat", () => {
  it.each([
    ["pt_BR", "pt-BR"],
    ["xx", DEFAULT_LOCALE],
  ])("formats %s dates in %s, English when Intl lacks the locale", (locale, tag) => {
    expect(dateFormat(locale).resolvedOptions().locale).toBe(tag);
  });
});
