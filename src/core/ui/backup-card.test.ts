import { afterEach, describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { englishI18n } from "../../../tests/helpers/i18n";
import { nextTask } from "../../../tests/helpers/tasks";
import { BACKUP_VERSION, encodeBackup, MAX_BACKUP_SIZE, readBackup } from "../backup/format";
import type { BareMessageKey } from "../i18n/t";
import { createIgnoreLists } from "../ignored";
import type { PickedFile } from "../ports";
import { DEFAULT_SETTINGS, parseSettings } from "../settings/settings";
import { createSettingsSource } from "../settings/settings-source";
import type { BackupCardDeps, RestoreReport } from "./backup-card";
import { FIELD_ERROR } from "./element";
import { mountSettingsForm } from "./settings-form";
import { BACKUPS_TAB } from "./tab-id";
import { createUiState } from "./ui-state";

const i18n = englishI18n();
const HIDE_AI = make.settings.kind("ai", { filter: "hide" });

/** Ignored games by scope: rows of app ID, name and the time each was ignored. */
type Games = NonNullable<Parameters<typeof make.allow.games>[0]>;

/** One fresh row of an ignored games list. */
const game = () => [make.appId(), make.text.name(), make.time()] as const;

/** The page's side of a restore report that it keeps across a reload. */
type KeptReport = Pick<BackupCardDeps, "restored" | "onRestoring">;

/** The card's line after a restore that skipped some entries of the file. */
function restoredLine({ added, skipped }: RestoreReport): string {
  return [
    i18n.plural("notice_backup_restored", added),
    i18n.plural("notice_backup_skipped", skipped),
  ].join(" ");
}

/** The full page form over one store, with a fake file transfer and these games ignored. */
async function setup(games: Games = {}, kept: KeptReport = {}) {
  const store = fake.countingStore(fake.store());
  const clock = fake.clock(make.backup.time);
  const settings = createSettingsSource(store);
  const lists = createIgnoreLists(store, clock);
  await lists.games.merge(make.allow.games(games));
  const files = fake.fileTransfer();
  const root = document.createElement("main");
  document.body.append(root);
  const form = await mountSettingsForm(root, {
    i18n,
    settings,
    lists,
    uiState: createUiState(store),
    context: "page",
    layout: "tabs",
    locales: ["en"],
    backup: { files, clock, ...kept },
  });
  // The card sits in the Backups tab, which a person opens to use it
  form.selectTab(BACKUPS_TAB);
  /** The Backup card, which its title names. */
  const card = (): Element | null => root.querySelector('[aria-labelledby$="-backup"]');
  /** A button of the card; another card may carry the same word, such as Cancel. */
  const button = (key: BareMessageKey): HTMLButtonElement => {
    const found = [...(card()?.querySelectorAll("button") ?? [])].find((each) =>
      each.textContent === i18n.t(key)
    );
    if (found === undefined) {
      throw new TypeError(key);
    }
    return found;
  };
  /** The text of a node of the Backup card, or undefined while it or a parent is hidden. */
  const shown = (selector: string): string | undefined => {
    const node = card()?.querySelector(selector);
    return node?.closest("[hidden]") === null ? node.textContent : undefined;
  };
  const pick = async (file: PickedFile): Promise<void> => {
    button("options_backup_restore").click();
    files.choose(file);
    await nextTask();
  };
  const click = async (key: BareMessageKey): Promise<void> => {
    button(key).click();
    await nextTask();
  };
  const stored = async () => parseSettings(await settings.read());
  return { root, store, settings, files, lists, card, button, shown, pick, click, stored };
}

type Card = Awaited<ReturnType<typeof setup>>;

/** A backup file that hides AI results and ignores these games. */
function backupFile(games: Games = {}): PickedFile {
  return make.backup.file(
    encodeBackup(make.backup.contents({ settings: HIDE_AI, games: make.allow.games(games) })),
  );
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("the Backup card", () => {
  it("is not in the form without a file transfer, as in the toolbar popup", async () => {
    const root = document.createElement("main");
    const store = fake.store();
    await mountSettingsForm(root, {
      i18n,
      settings: createSettingsSource(store),
      lists: createIgnoreLists(store, fake.clock(make.time())),
      uiState: createUiState(store),
      context: "popup",
      layout: "list",
      locales: ["en"],
    });
    expect(root.textContent).not.toContain(i18n.t("options_section_backup"));
  });

  it("downloads a backup of what is stored and says so", async () => {
    const games = { all: [game()] };
    const { files, click, shown } = await setup(games);
    await click("options_backup_download");
    expect(files.files.map((file) => readBackup(file.text))).toMatchObject([
      { kind: "backup", contents: { games: make.allow.games(games) } },
    ]);
    expect(shown(".tks-card-status")).toBe(i18n.t("notice_backup_downloaded"));
  });

  it.each<readonly [string, (card: Card) => void]>([
    ["the store cannot be read", ({ store }) => {
      store.break();
    }],
    ["the browser refuses the download", ({ files }) => {
      files.refuse();
    }],
  ])("shows the create error when %s", async (_case, fail) => {
    const card = await setup();
    fail(card);
    await card.click("options_backup_download");
    expect(card.shown(`.${FIELD_ERROR}`)).toBe(i18n.t("error_backup_create"));
  });
});

describe("picking a backup file", () => {
  it("shows the check with the date and counts, focused, and changes nothing yet", async () => {
    const { card, pick, shown, stored } = await setup();
    const games = { all: [game()], drm: [game()] };
    await pick(backupFile(games));
    const number = String(Object.values(games).flat().length);
    const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(make.backup.time);
    expect(shown(".tks-confirm-title")).toBe(
      i18n.t("options_backup_summary_title", { date }),
    );
    expect(card()?.querySelector(".tks-confirm-list li")?.textContent).toBe(
      i18n.t("options_backup_summary_list", { list: i18n.t("options_section_allow"), number }),
    );
    expect(document.activeElement?.className).toBe("tks-confirm-title");
    expect(await stored()).toStrictEqual(DEFAULT_SETTINGS);
  });

  const name = make.text.fileName();

  it.each(
    [
      ["not JSON", make.backup.file(make.http.body(), name), "error_backup_invalid"],
      [
        "not a backup",
        make.backup.file(JSON.stringify(make.text.note()), name),
        "error_backup_invalid",
      ],
      [
        "too large",
        make.backup.file(make.backup.text(), name, MAX_BACKUP_SIZE + 1),
        "error_backup_invalid",
      ],
      [
        "newer",
        make.backup.file(make.backup.text({ version: BACKUP_VERSION + 1 }), name),
        "error_backup_newer",
      ],
      ["unreadable", make.backup.unreadableFile(name), "error_backup_read"],
    ] as const,
  )("names a file that is %s, and opens no check", async (_case, file, key) => {
    const { pick, shown } = await setup();
    await pick(file);
    expect(shown(`.${FIELD_ERROR}`)).toBe(i18n.t(key, { name }));
    expect(shown(".tks-confirm-title")).toBeUndefined();
  });

  it("shows file text as text, never as markup", async () => {
    const [fileName, gameName] = [make.text.markup(), make.text.markup()];
    const { root, pick, click } = await setup();
    await pick(make.backup.file(make.http.body(), fileName));
    expect(root.textContent).toContain(fileName);
    await pick(backupFile({ all: [[make.appId(), gameName, make.time()]] }));
    await click("options_backup_confirm");
    expect(root.textContent).toContain(gameName);
    expect(root.querySelector("b")).toBeNull();
  });

  it("closes the check on Cancel, changes nothing and returns focus", async () => {
    const { button, pick, click, shown, stored } = await setup();
    await pick(backupFile());
    await click("options_backup_cancel");
    expect(shown(".tks-confirm-title")).toBeUndefined();
    expect(await stored()).toStrictEqual(DEFAULT_SETTINGS);
    expect(document.activeElement).toBe(button("options_backup_restore"));
  });
});

describe("confirming a restore", () => {
  it("applies the file, redraws the lists, says what it added and returns focus", async () => {
    const [kept, added] = [game(), game()];
    const { root, button, pick, click, shown, stored } = await setup({ all: [kept] });
    await pick(backupFile({ all: [kept, added] }));
    await click("options_backup_confirm");
    expect(await stored()).toStrictEqual(HIDE_AI);
    expect(root.textContent).toContain(added[1]);
    expect(shown(".tks-card-status")).toBe(i18n.plural("notice_backup_restored", 1));
    expect(document.activeElement).toBe(button("options_backup_restore"));
  });

  it("counts the entries it left out, in the check and after", async () => {
    const { card, pick, click, shown } = await setup();
    const broken = make.appIds(2).map((id) => [String(id), {}] as const);
    const all = Object.fromEntries(broken);
    await pick(make.backup.file(make.backup.text({ ignored: { games: { all } } })));
    const skipped = i18n.plural("options_backup_summary_skipped", broken.length);
    expect(card()?.querySelector(".tks-confirm-list")?.textContent).toContain(skipped);
    await click("options_backup_confirm");
    expect(shown(".tks-card-status")).toBe(
      restoredLine(make.backup.report({ added: 0, skipped: broken.length })),
    );
  });

  it("holds its report for the page while the restored settings land", async () => {
    const onRestoring = fake.listener();
    const heard = fake.listener();
    const { settings, pick, click } = await setup({}, { onRestoring });
    settings.subscribe(() => {
      heard(onRestoring.mock.lastCall?.[0]);
    });
    await pick(backupFile({ all: [game()] }));
    await click("options_backup_confirm");
    expect(heard.mock.calls).toStrictEqual([[make.backup.report({ added: 1, skipped: 0 })]]);
    expect(onRestoring).toHaveBeenLastCalledWith(undefined);
  });

  it("shows the report the page kept across its reload", async () => {
    const report = make.backup.report();
    const { shown } = await setup({}, { restored: report });
    expect(shown(".tks-card-status")).toBe(restoredLine(report));
  });

  it("keeps the check open with the restore error when the write fails", async () => {
    const onRestoring = fake.listener();
    const { store, pick, click, shown } = await setup({}, { onRestoring });
    await pick(backupFile());
    store.break();
    await click("options_backup_confirm");
    expect(onRestoring).toHaveBeenLastCalledWith(undefined);
    expect(shown(`.${FIELD_ERROR}`)).toBe(i18n.t("error_backup_restore"));
    expect(shown(".tks-confirm-title")).toBeDefined();
  });
});
