import { afterEach, describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { found } from "../../../tests/helpers/found";
import { englishI18n } from "../../../tests/helpers/i18n";
import { loggedFailure } from "../../../tests/helpers/recording-logger";
import { mountForm, openCard } from "../../../tests/helpers/settings-form";
import { readSample, SAMPLE_FILE_NAME } from "../backup/sample";
import type { BareMessageKey } from "../i18n/t";
import { createIgnoreLists } from "../ignored";
import { KIND_IDS } from "../kinds/id";
import { DEFAULT_SETTINGS, defaultsPatch, parseSettings, wholePatch } from "../settings/settings";
import { createSettingsSource } from "../settings/settings-source";
import { FIELD_ERROR } from "./element";
import { GENERAL_TAB } from "./tab-id";

const i18n = englishI18n();

/** Settings of the person's own: Spanish, debug on, a tag moved, colored and hidden. */
const OWN = make.settings.kind("drm", { filter: "hide", color: make.color() }, {
  ...DEFAULT_SETTINGS,
  locale: "es",
  debug: true,
  order: [...KIND_IDS].reverse(),
});

/** What an apply stores: the sample's tags and tag order, with the person's language and debug. */
const APPLIED = {
  ...found(readSample(), SAMPLE_FILE_NAME).contents.settings,
  locale: OWN.locale,
  debug: OWN.debug,
};

/** The clicks that apply the sample: the opener, then the primary button of its check. */
const APPLY = ["options_sample_apply", "options_sample_apply_confirm"] as const;

/** The full page over one store with those settings and a game ignored, on the card's tab. */
async function setup() {
  const store = fake.countingStore(fake.store());
  const settings = createSettingsSource(store);
  await settings.patch(wholePatch(OWN));
  const lists = createIgnoreLists(store, fake.clock(make.time()));
  await lists.games.merge(make.allow.games({ all: [make.allow.gameRow()] }));
  const files = fake.fileTransfer();
  const { logger, sink } = fake.logger();
  const mounted = await mountForm({
    settings,
    lists,
    logger,
    backup: { files, clock: fake.clock(make.backup.time) },
  });
  const card = openCard(mounted, GENERAL_TAB, "sample");
  const clicks = async (keys: readonly BareMessageKey[]): Promise<void> => {
    for (const key of keys) {
      await card.click(key);
    }
  };
  /** Whether Undo is on screen. */
  const undoShown = (): boolean => card.button("options_sample_undo").closest("[hidden]") === null;
  const stored = async () => parseSettings(await settings.read());
  return { ...card, store, settings, lists, files, sink, clicks, undoShown, stored };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("the card of the bundled sample", () => {
  it("downloads the file this build ships, byte for byte, and says so", async () => {
    const { files, click, shown } = await setup();
    await click("options_sample_download");

    expect(files.files).toStrictEqual([{ name: SAMPLE_FILE_NAME, text: make.backup.sample }]);
    expect(shown(".tks-card-status")).toStrictEqual([i18n.t("notice_sample_downloaded")]);
  });

  it("opens a check that lists what changes, focused, and changes nothing yet", async () => {
    const { click, shown, stored } = await setup();
    await click("options_sample_apply");
    const lines = [
      "options_sample_apply_tags",
      "options_sample_apply_words",
      "options_sample_apply_order",
      "options_reset_settings_keep",
    ] as const;

    expect(shown(".tks-confirm-title")).toStrictEqual([i18n.t("options_sample_apply_title")]);
    expect(shown(".tks-confirm-list li")).toStrictEqual(lines.map((key) => i18n.t(key)));
    expect(document.activeElement?.textContent).toBe(i18n.t("options_sample_apply_title"));
    expect(await stored()).toStrictEqual(OWN);
  });

  it("closes the check on Cancel, writes nothing and returns focus", async () => {
    const { store, button, click, shown } = await setup();
    const writes = store.calls.set;
    await click("options_sample_apply");
    await click("options_backup_cancel");

    expect(shown(".tks-confirm-title")).toStrictEqual([]);
    expect(store.calls.set).toBe(writes);
    expect(document.activeElement).toBe(button("options_sample_apply"));
  });

  it("writes the sample's tags and order, and keeps the language, debug and lists", async () => {
    const { lists, clicks, stored } = await setup();
    const ignored = await lists.games.list();
    await clicks(APPLY);

    expect(await stored()).toStrictEqual(APPLIED);
    expect(await lists.games.list()).toStrictEqual(ignored);
  });

  it("closes the check and says it applied", async () => {
    const { clicks, shown } = await setup();
    await clicks(APPLY);

    expect(shown(".tks-confirm-title")).toStrictEqual([]);
    expect(shown(".tks-card-status")).toStrictEqual([i18n.t("notice_sample_applied")]);
  });

  it("offers Undo only after an apply, and moves focus to it", async () => {
    const { button, clicks, undoShown } = await setup();
    expect(undoShown()).toBe(false);
    await clicks(APPLY);

    expect(undoShown()).toBe(true);
    expect(document.activeElement).toBe(button("options_sample_undo"));
  });

  it.each<readonly [string, readonly BareMessageKey[]]>([
    ["one apply", APPLY],
    ["two applies", [...APPLY, ...APPLY]],
  ])("puts the settings from before %s back on Undo", async (_case, applies) => {
    const { clicks, stored } = await setup();
    await clicks([...applies, "options_sample_undo"]);

    expect(await stored()).toStrictEqual(OWN);
  });

  it("takes Undo away after it, says so and returns focus to the opener of the check", async () => {
    const { button, clicks, shown, undoShown } = await setup();
    await clicks([...APPLY, "options_sample_undo"]);

    expect(undoShown()).toBe(false);
    expect(shown(".tks-card-status")).toStrictEqual([i18n.t("notice_sample_undone")]);
    expect(document.activeElement).toBe(button("options_sample_apply"));
  });

  it("takes Undo and its report away once the settings change elsewhere", async () => {
    const { settings, clicks, shown, undoShown } = await setup();
    await clicks(APPLY);
    await settings.patch(defaultsPatch());

    expect(undoShown()).toBe(false);
    expect(shown(".tks-card-status")).toStrictEqual([]);
  });

  it.each(
    [
      {
        write: "the apply",
        before: [],
        after: APPLY,
        error: "error_sample_apply",
        undo: false,
        focus: "options_sample_apply_confirm",
      },
      {
        write: "the undo",
        before: APPLY,
        after: ["options_sample_undo"],
        error: "error_sample_undo",
        undo: true,
        focus: "options_sample_undo",
      },
    ] as const,
  )(
    "names and logs a failed write of $write, changes nothing and keeps focus on its button",
    async ({ before, after, error, undo, focus }) => {
      const { store, sink, button, clicks, shown, stored, undoShown } = await setup();
      await clicks(before);
      const settings = await stored();
      const cause = new Error();
      store.breakWrites(cause);
      await clicks(after);

      expect(shown(`.${FIELD_ERROR}`)).toStrictEqual([i18n.t(error)]);
      expect(sink.error).toHaveBeenCalledExactlyOnceWith(...loggedFailure(i18n, error, cause));
      expect(await stored()).toStrictEqual(settings);
      expect(undoShown()).toBe(undo);
      expect(document.activeElement).toBe(button(focus));
    },
  );

  it("takes no other action while a write runs", async () => {
    const { button, click, files, shown } = await setup();
    await click("options_sample_apply");
    button("options_sample_apply_confirm").click();
    await click("options_sample_download");

    expect(files.files).toStrictEqual([]);
    expect(shown(".tks-card-status")).toStrictEqual([i18n.t("notice_sample_applied")]);
  });

  it("is not in the form without a file transfer, as in the toolbar popup", async () => {
    const { root } = await mountForm();
    expect(root.textContent).not.toContain(i18n.t("options_section_sample"));
  });
});
