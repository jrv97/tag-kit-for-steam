import { describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { found } from "../../../tests/helpers/found";
import { CREATOR_ROLES } from "../creator";
import { createIgnoreLists } from "../ignored";
import { parseSettings } from "../settings/settings";
import { createSettingsSource } from "../settings/settings-source";
import { restoreBackup } from "./backup";
import { readSample, SAMPLE_FILE_NAME } from "./sample";

describe("the sample this build ships", () => {
  it("is a backup a restore accepts, and lands as the settings and lists it names", async () => {
    const { contents } = found(readSample(), SAMPLE_FILE_NAME);
    const store = fake.store();
    const settings = createSettingsSource(store);
    const clock = fake.clock(make.backup.time);
    const lists = createIgnoreLists(store, clock);
    await restoreBackup({ settings, lists, clock }, contents);

    expect(parseSettings(await settings.read())).toStrictEqual(contents.settings);
    expect(
      await Promise.all([
        lists.games.list(),
        ...CREATOR_ROLES.map((role) => lists.creators[role].list()),
      ]),
    ).toStrictEqual([contents.games, ...CREATOR_ROLES.map((role) => contents.creators[role])]);
  });
});
