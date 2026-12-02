import { describe, expect, it } from "vitest";
import { make } from "../../tests/helpers/factory";
import { isVerdictKey, verdictKey } from "./storage-keys";

describe("verdict keys", () => {
  it("keys an app ID", () => {
    const id = make.appId();
    expect(verdictKey(id)).toBe(`v1:a:${String(id)}`);
    expect(isVerdictKey(verdictKey(id))).toBe(true);
  });

  it.each(["v1:settings", "v1:allow", "v1:meta", "v1:breaker", "v2:a:1", "a:1"])(
    "does not take %j for a verdict key",
    (key) => {
      expect(isVerdictKey(key)).toBe(false);
    },
  );
});
