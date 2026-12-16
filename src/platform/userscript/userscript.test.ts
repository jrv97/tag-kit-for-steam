// @vitest-environment-options {"url":"https://store.steampowered.com/search/?term=roguelike"}
import { afterEach, describe, expect, it } from "vitest";
import searchItems from "../../../tests/fixtures/getitems/search-roguelike-50.json";
import { frames } from "../../../tests/helpers/dom";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { englishI18n } from "../../../tests/helpers/i18n";
import { loadPage } from "../../../tests/helpers/surfaces";
import type { App } from "../../core/app";
import type { KindId } from "../../core/kinds/id";
import { encodeSettings } from "../../core/settings/settings";
import { ALLOW_KEY, isVerdictKey, SETTINGS_KEY } from "../../core/storage-keys";
import { startUserscript, type UserscriptEnv } from "./userscript";

const i18n = englishI18n();
// The captured row of 4461450 carries the AI and the Early Access tags.
const DISCLOSED_BADGES = 2;

/** The list filter mode the page root carries for `kind`. */
function filterOf(kind: KindId): string | null {
  return document.documentElement.getAttribute(`data-tks-filter-${kind}`);
}

let app: App | undefined;

/** Tells the page that a stored ignore list changed, given the registered menu commands. */
type Tell = (commands: ReadonlyMap<string, () => void>) => Promise<void>;

/** A manager with a change listener, which reports the change. */
function reported(): readonly [Partial<UserscriptEnv>, Tell] {
  const watch = fake.watch();
  return [{ watchValue: watch.watch }, () => {
    watch.notify(ALLOW_KEY, undefined);
    return Promise.resolve();
  }];
}

/** A manager without one, where the settings dialog opens and closes. */
function dialogClosed(): readonly [Partial<UserscriptEnv>, Tell] {
  const close = () =>
    document.querySelector(".tks-dialog-host")?.shadowRoot?.querySelector<HTMLElement>(
      "[data-tks-close]",
    );
  return [{}, async (commands) => {
    commands.get(i18n.t("userscript_menu_settings"))?.();
    await expect.poll(close).toBeTruthy();
    close()?.click();
  }];
}

function setup(overrides: Partial<UserscriptEnv> = {}) {
  loadPage(make.page.surface("search"));
  document.documentElement.lang = "en";
  const gm = fake.gm();
  const server = fake.fetch([make.item.route(make.fixture.items(searchItems))]);
  const commands = new Map<string, () => void>();
  const added: string[] = [];
  const env: UserscriptEnv = {
    document,
    storage: gm,
    fetch: server.fetch,
    console: fake.console(),
    addStyle: (css) => added.push(css),
    watchValue: undefined,
    registerMenuCommand: (caption, run) => commands.set(caption, run),
    ...overrides,
  };
  return { env, gm, server, commands, added };
}

afterEach(() => {
  app?.stop();
  app = undefined;
  document.querySelector(".tks-dialog-host")?.remove();
  document.documentElement.removeAttribute("data-tks-filter");
});

describe("startUserscript", () => {
  it("badges the search rows with one cookie-less GetItems request", async () => {
    const { env, server, gm, added } = setup();
    app = await startUserscript(env);
    await expect.poll(() => document.querySelectorAll(".tks-badge").length).toBe(DISCLOSED_BADGES);

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.init.credentials).toBe("omit");
    // The verdicts went to GM storage, not to the page
    expect(gm.writes.some(isVerdictKey)).toBe(true);
    // The page CSS went through addStyle, not through adopted sheets
    expect(added.join(" ")).toContain(".tks-badge");
    expect(document.adoptedStyleSheets).toHaveLength(0);
  });

  it("falls back to core's own page styles where addStyle throws", async () => {
    const { env } = setup({
      addStyle: () => {
        throw new TypeError();
      },
    });
    app = await startUserscript(env);

    expect(
      document.adoptedStyleSheets.length + document.querySelectorAll("style.tks-styles").length,
    )
      .toBeGreaterThan(0);
  });

  it.each(
    [
      [0, "userscript_menu_quick", "list"],
      [1, "userscript_menu_settings", "tabs"],
    ] as const,
  )("menu command %i is %s, which opens the dialog's %s view", async (index, key, view) => {
    const { env, commands } = setup();
    app = await startUserscript(env);

    const [caption, open] = [...commands][index] ?? [];
    expect(caption).toBe(i18n.t(key));
    open?.();
    const dialog = () =>
      document.querySelector(".tks-dialog-host")?.shadowRoot?.querySelector("dialog");
    await expect.poll(() => dialog()?.open).toBe(true);
    expect(dialog()?.getAttribute("data-tks-view")).toBe(view);
    // No value change listener here, so the dialog notes that other tabs apply changes on reload
    expect(dialog()?.querySelector(".tks-dialog-note")).not.toBeNull();
  });

  it("applies settings changed in another tab where the manager reports them", async () => {
    const watch = fake.watch();
    const { env } = setup({ watchValue: watch.watch });
    app = await startUserscript(env);
    expect(filterOf("ai")).toBe("off");

    watch.notify(SETTINGS_KEY, encodeSettings(make.settings.kind("ai", { filter: "hide" })));
    expect([filterOf("ai"), filterOf("drm")]).toStrictEqual(["hide", "off"]);
  });

  it.each<[string, () => readonly [Partial<UserscriptEnv>, Tell]]>([
    ["the manager reports it", reported],
    ["the settings dialog closes, with no change listener", dialogClosed],
  ])("draws a chip again once the game leaves its ignore list and %s", async (_name, wiring) => {
    const [overrides, tell] = wiring();
    const { env, gm, commands } = setup(overrides);
    await gm.setValue(ALLOW_KEY, make.raw.v2Allow("ai", make.fixture.app.searchDisclosed));
    app = await startUserscript(env);
    await expect.poll(() => document.querySelectorAll(".tks-badge").length).toBe(1);

    await gm.deleteValue(ALLOW_KEY);
    await tell(commands);
    await expect.poll(() => document.querySelectorAll(".tks-badge").length).toBe(DISCLOSED_BADGES);
  });

  it("starts on stored settings", async () => {
    const { env, gm } = setup();
    await gm.setValue(
      SETTINGS_KEY,
      encodeSettings(make.settings.kind("ai", { filter: "dim" })),
    );
    app = await startUserscript(env);

    expect(filterOf("ai")).toBe("dim");
  });

  it("does nothing while stored off, and badges once another tab turns it on", async () => {
    const watch = fake.watch();
    const { env, gm, server, added } = setup({ watchValue: watch.watch });
    await gm.setValue(SETTINGS_KEY, encodeSettings(make.settings({ enabled: false })));
    app = await startUserscript(env);
    await frames();
    const marks = [...document.querySelectorAll("*")].flatMap((node) =>
      node.getAttributeNames().filter((name) => name.startsWith("data-tks-"))
    );
    expect([server.calls.length, marks, added]).toStrictEqual([0, [], []]);

    watch.notify(SETTINGS_KEY, encodeSettings(make.settings()));
    await expect.poll(() => document.querySelectorAll(".tks-badge").length).toBe(DISCLOSED_BADGES);
  });
});
