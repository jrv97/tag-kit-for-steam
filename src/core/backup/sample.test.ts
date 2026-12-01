import { describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { createIgnoreLists } from "../ignored";
import { parseSettings } from "../settings/settings";
import { createSettingsSource } from "../settings/settings-source";
import { restoreBackup } from "./backup";
import { readSample, SAMPLE_FILE_NAME } from "./sample";

describe("the sample this build ships", () => {
  it("is a backup a restore accepts, and lands as the settings it names", async () => {
    const sample = readSample();
    if (sample === undefined) {
      throw new TypeError(SAMPLE_FILE_NAME);
    }
    const store = fake.store();
    const settings = createSettingsSource(store);
    const clock = fake.clock(make.backup.time);
    await restoreBackup(
      { settings, lists: createIgnoreLists(store, clock), clock },
      sample.contents,
    );

    expect(parseSettings(await settings.read())).toStrictEqual(sample.contents.settings);
  });
});
