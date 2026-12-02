import { describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { englishI18n } from "../../../tests/helpers/i18n";
import { TksError } from "../errors";
import { failureText } from "./failure";

describe("failureText", () => {
  it("logs the error with its cause and returns its catalog text", () => {
    const i18n = englishI18n();
    const { logger, sink } = fake.logger();
    const params = { name: make.text.fileName() };
    const error = new TksError("error_backup_read", params, { cause: new Error() });
    const text = i18n.t("error_backup_read", params);
    expect(failureText({ i18n, logger }, error)).toBe(text);
    expect(sink.error).toHaveBeenCalledExactlyOnceWith("[tks]", text, error);
  });
});
