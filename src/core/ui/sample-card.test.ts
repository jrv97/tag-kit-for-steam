import { afterEach, describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { englishI18n } from "../../../tests/helpers/i18n";
import { mountForm } from "../../../tests/helpers/settings-form";
import { nextTask } from "../../../tests/helpers/tasks";
import { readBackup } from "../backup/format";
import { SAMPLE_FILE_NAME } from "../backup/sample";
import type { BareMessageKey } from "../i18n/t";
import { KIND_IDS } from "../kinds/id";
import { DEFAULT_SETTINGS, parseSettings, type Settings, wholePatch } from "../settings/settings";
import { createSettingsSource } from "../settings/settings-source";
import { FIELD_ERROR } from "./element";

const i18n = englishI18n();

/** Settings of the person's own: Spanish, debug on, a tag moved, colored and hidden. */
const OWN = make.settings.kind("drm", { filter: "hide", color: make.color() }, {
  ...DEFAULT_SETTINGS,
  locale: "es",
  debug: true,
  order: [...KIND_IDS].reverse(),
});

/** The clicks that apply the sample: the opener, then the primary button of its check. */
const APPLY = ["options_sample_apply", "options_sample_apply_confirm"] as const;

/** What the sample's own file names, read with the backup code the restore uses. */
function sampleSettings(): Settings {
  const reading = readBackup(make.backup.sample);
  if (reading.kind !== "backup") {
    throw new TypeError(reading.kind);
  }
  return reading.contents.settings;
}

/** The full page with those settings and a fake download, the card's parts by role. */
async function setup() {
  const store = fake.countingStore(fake.store());
  const settings = createSettingsSource(store);
  await settings.patch(wholePatch(OWN));
  const files = fake.fileTransfer();
  const { root } = await mountForm({
    settings,
    backup: { files, clock: fake.clock(make.backup.time) },
  });
  /** The Sample settings card, which its title names. */
  const card = root.querySelector('[aria-labelledby$="-sample"]');
  /** A button of the card; another card may carry the same word, such as Cancel. */
  const button = (key: BareMessageKey): HTMLButtonElement => {
    const found = [...(card?.querySelectorAll("button") ?? [])].find((each) =>
      each.textContent === i18n.t(key)
    );
    if (found === undefined) {
      throw new TypeError(key);
    }
    return found;
  };
  const click = async (key: BareMessageKey): Promise<void> => {
    button(key).click();
    await nextTask();
  };
  /** The text of a node of the card, or undefined while it or a parent is hidden. */
  const shown = (selector: string): string | undefined => {
    const node = card?.querySelector(selector);
    return node?.closest("[hidden]") === null ? node.textContent : undefined;
  };
  const stored = async () => parseSettings(await settings.read());
  return { root, store, files, card, button, click, shown, stored };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("the card of the bundled sample", () => {
  it("downloads the file this build ships, byte for byte, and says so", async () => {
    const { files, click, shown } = await setup();
    await click("options_sample_download");

    expect(files.files).toStrictEqual([{ name: SAMPLE_FILE_NAME, text: make.backup.sample }]);
    expect(shown(".tks-card-status")).toBe(i18n.t("notice_sample_downloaded"));
  });

  it("opens a check that lists what changes, focused, and changes nothing yet", async () => {
    const { card, click, shown, stored } = await setup();
    await click("options_sample_apply");
    const lines = [
      "options_sample_apply_tags",
      "options_sample_apply_words",
      "options_sample_apply_order",
      "options_reset_settings_keep",
    ] as const;

    expect(shown(".tks-confirm-title")).toBe(i18n.t("options_sample_apply_title"));
    expect([...card?.querySelectorAll(".tks-confirm-list li") ?? []].map((li) => li.textContent))
      .toStrictEqual(lines.map((key) => i18n.t(key)));
    expect(document.activeElement?.textContent).toBe(i18n.t("options_sample_apply_title"));
    expect(await stored()).toStrictEqual(OWN);
  });

  it("replaces every tag and the tag order, and keeps the language and debug", async () => {
    const { click, shown, stored } = await setup();
    for (const step of APPLY) {
      await click(step);
    }

    expect(await stored()).toStrictEqual({
      ...sampleSettings(),
      locale: OWN.locale,
      debug: OWN.debug,
    });
    expect(shown(".tks-confirm-title")).toBeUndefined();
    expect(shown(".tks-card-status")).toBe(i18n.t("notice_sample_applied"));
  });

  it("puts the settings from before the apply back on Undo, and returns focus", async () => {
    const { button, click, shown, stored } = await setup();
    const undo = button("options_sample_undo");
    expect(undo.hidden).toBe(true);
    for (const step of APPLY) {
      await click(step);
    }
    expect(undo.hidden).toBe(false);
    expect(document.activeElement).toBe(undo);
    await click("options_sample_undo");

    expect(await stored()).toStrictEqual(OWN);
    expect(undo.hidden).toBe(true);
    expect(shown(".tks-card-status")).toBe(i18n.t("notice_sample_undone"));
    expect(document.activeElement).toBe(button("options_sample_apply"));
  });

  it.each<readonly [string, readonly BareMessageKey[], readonly BareMessageKey[], BareMessageKey]>([
    ["the apply", [], APPLY, "error_sample_apply"],
    ["the undo", APPLY, ["options_sample_undo"], "error_sample_undo"],
  ])("names a write of %s that fails", async (_case, before, after, key) => {
    const { store, click, shown } = await setup();
    for (const step of before) {
      await click(step);
    }
    store.break();
    for (const step of after) {
      await click(step);
    }

    expect(shown(`.${FIELD_ERROR}`)).toBe(i18n.t(key));
  });

  it("takes no other action while a write runs", async () => {
    const { button, click, files, shown } = await setup();
    await click("options_sample_apply");
    button("options_sample_apply_confirm").click();
    await click("options_sample_download");

    expect(files.files).toStrictEqual([]);
    expect(shown(".tks-card-status")).toBe(i18n.t("notice_sample_applied"));
  });

  it("is not in the form without a file transfer, as in the toolbar popup", async () => {
    const { root } = await mountForm();
    expect(root.textContent).not.toContain(i18n.t("options_section_sample"));
  });
});
