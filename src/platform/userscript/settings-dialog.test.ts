import { afterEach, describe, expect, it, vi } from "vitest";
import { make } from "../../../tests/helpers/factory";
import { fake } from "../../../tests/helpers/fakes";
import { englishI18n } from "../../../tests/helpers/i18n";
import { writeSettings } from "../../../tests/helpers/settings";
import { dialogDeps as deps } from "../../../tests/helpers/settings-dialog";
import { KINDS } from "../../core/kinds/registry";
import { parseSettings } from "../../core/settings/settings";
import { createSettingsSource } from "../../core/settings/settings-source";
import { FIELD_ERROR } from "../../core/ui/element";
import { createUiState } from "../../core/ui/ui-state";
import { openSettingsDialog } from "./settings-dialog";

const i18n = englishI18n();

const host = () => document.querySelector(".tks-dialog-host");
const dialog = () => host()?.shadowRoot?.querySelector("dialog") ?? null;

afterEach(() => {
  host()?.remove();
  document.body.replaceChildren();
});

describe("openSettingsDialog", () => {
  it("opens a modal dialog titled with the product name, in a shadow root", async () => {
    await openSettingsDialog(deps(true));

    expect(dialog()?.open).toBe(true);
    expect(dialog()?.querySelector(".tks-dialog-title")?.textContent).toBe(i18n.t("ext_name"));
    expect(dialog()?.querySelector("[data-tks-setting='badge']")).not.toBeNull();
    expect(document.querySelector("[data-tks-setting='badge']")).toBeNull();
  });

  it.each(
    [
      ["tabs", ["options_power_name", "userscript_close"]],
      ["list", ["options_power_name", "options_all_settings", "userscript_close"]],
    ] as const,
  )("heads the %s view with the buttons %j", async (layout, names) => {
    await openSettingsDialog({ ...deps(), layout });

    const buttons = dialog()?.querySelectorAll<HTMLElement>(".tks-dialog-head button") ?? [];
    const shown = [...buttons].map((button) =>
      [button.title, button.textContent].find((name) => name !== "")
    );
    expect(shown).toStrictEqual(names.map((key) => i18n.t(key)));
  });

  it("has the Backup card, whose file input stays inside the modal dialog", async () => {
    await openSettingsDialog(deps(true));

    const buttons = [...(dialog()?.querySelectorAll("button") ?? [])];
    buttons.find((button) => button.textContent === i18n.t("options_backup_restore"))?.click();
    expect(dialog()?.querySelector("input[type='file']")).not.toBeNull();
  });

  it("shows a color field for each tag, which the toolbar popup does not", async () => {
    await openSettingsDialog(deps(true));

    const fields = dialog()?.querySelectorAll("[data-tks-setting='color']") ?? [];
    expect(fields).toHaveLength(KINDS.length);
    const label = dialog()?.querySelector(`label[for="${fields[0]?.id}"]`);
    expect(label?.textContent).toBe(i18n.t("options_color_label"));
    expect(dialog()?.querySelector(".tks-options")?.getAttribute("data-tks-context")).toBe("popup");
  });

  it("saves a typed color and applies it inside the dialog", async () => {
    const store = fake.store();
    await openSettingsDialog(deps(true, store));

    const field = dialog()?.querySelector<HTMLInputElement>(
      "[data-tks-setting='color'][data-tks-for='ai']",
    );
    if (field === null || field === undefined) {
      throw new TypeError();
    }
    const color = make.color();
    // Typed without the hash and in capitals; the saved value comes back in normal form
    field.value = color.slice(1).toUpperCase();
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.waitFor(() => {
      expect(field.value).toBe(color);
    });
    const form = dialog()?.querySelector<HTMLElement>(".tks-options");
    expect(form?.style.getPropertyValue("--tks-kind-color-ai")).toBe(color);
    const stored = parseSettings(await createSettingsSource(store).read());
    expect(stored.kinds.ai.color).toBe(color);
  });

  it("has the language picker in General, and its tabs keep the store's address", async () => {
    const store = fake.store();
    await openSettingsDialog(deps(true, store));

    const general = dialog()?.querySelector("[role=tabpanel]:not([hidden])");
    expect(general?.querySelector("select[data-tks-setting='locale']")).not.toBeNull();
    const before = location.href;
    dialog()?.querySelector<HTMLElement>("[role=tab][data-tks-tab='drm']")?.click();
    expect(location.href).toBe(before);
    await vi.waitFor(async () => {
      expect(await createUiState(store).read()).toBe("drm");
    });
  });

  it.each([
    ["a tag's name", "a[data-tks-open-tab='drm']", "drm", true],
    ["a tag's name while Tag Kit is off", "a[data-tks-open-tab='drm']", "drm", false],
    ["the gear", "button.tks-gear", "pvp", true],
  ])("turns quick settings into the tabs from %s", async (_name, control, tab, enabled) => {
    const store = fake.store();
    await writeSettings(createSettingsSource(store), make.settings({ enabled }));
    await createUiState(store).setTab("pvp");
    await openSettingsDialog({ ...deps(true, store), layout: "list" });
    dialog()?.querySelector<HTMLElement>(control)?.click();

    await vi.waitFor(() => {
      const selected = dialog()?.querySelector("[role=tab][aria-selected=true]");
      expect(selected?.getAttribute("data-tks-tab")).toBe(tab);
      expect(host()?.shadowRoot?.activeElement).toBe(selected);
    });
    expect(dialog()?.getAttribute("data-tks-view")).toBe("tabs");
    expect(dialog()?.querySelector(".tks-gear")).toBeNull();
    expect(dialog()?.querySelectorAll(".tks-power")).toHaveLength(1);
  });

  it("stops following the page when it closes while the tabs load", async () => {
    const progress = fake.progressSource();
    await openSettingsDialog({ ...deps(), layout: "list", progress });
    dialog()?.querySelector<HTMLElement>(".tks-gear")?.click();
    dialog()?.close();
    // The tabs still load, and follow the page until they are done
    expect(progress.listening).toBe(1);

    await vi.waitFor(() => {
      expect(progress.listening).toBe(0);
    });
  });

  it("logs a failure to draw the tabs", async () => {
    const { logger, sink } = fake.logger();
    const progress = fake.progressSource();
    await openSettingsDialog({ ...deps(), layout: "list", logger, progress });
    const cause = new Error();
    vi.spyOn(progress, "subscribe").mockImplementationOnce(() => {
      throw cause;
    });
    dialog()?.querySelector<HTMLElement>(".tks-gear")?.click();

    await vi.waitFor(() => {
      expect(sink.error.mock.calls).toStrictEqual([["[tks]", i18n.t("error_unexpected"), cause]]);
    });
  });

  it.each(
    [
      ["tabs", "tabs", "tabs"],
      ["list", "list", "list"],
      ["list", "tabs", "tabs"],
      ["tabs", "list", "tabs"],
    ] as const,
  )("with %s open, opening %s leaves one dialog, on %s", async (first, second, view) => {
    await openSettingsDialog({ ...deps(), layout: first });
    const before = host();
    await openSettingsDialog({ ...deps(), layout: second });

    await vi.waitFor(() => {
      expect(dialog()?.querySelectorAll("[role=tab]").length === 0).toBe(view === "list");
    });
    expect(dialog()?.getAttribute("data-tks-view")).toBe(view);
    expect([...document.querySelectorAll(".tks-dialog-host")]).toStrictEqual([before]);
  });

  it("drops the second click of a double click on a tag's name", async () => {
    await openSettingsDialog({ ...deps(), layout: "list" });
    const click = (target: Element | null | undefined, detail: number) =>
      target?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail }));
    click(dialog()?.querySelector("a[data-tks-open-tab='drm']"), 1);
    await vi.waitFor(() => {
      expect(dialog()?.querySelector("[role=tab]")).not.toBeNull();
    });
    const control = dialog()?.querySelector<HTMLInputElement>(
      "[role=tabpanel]:not([hidden]) [role=switch]",
    );
    const before = control?.checked;

    click(control, 2);
    expect(control?.checked).toBe(before);
    click(control, 1);
    expect(control?.checked).toBe(before === false);
  });

  it("closes with its close button, removes itself, returns focus and tells the page", async () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const onClose = fake.spy();
    await openSettingsDialog({ ...deps(true), onClose });

    const close = dialog()?.querySelector<HTMLElement>("[data-tks-close]");
    expect(close?.textContent).toBe(i18n.t("userscript_close"));
    close?.click();

    expect(host()).toBeNull();
    expect(document.activeElement).toBe(opener);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("follows the page's load progress above the tabs until it closes", async () => {
    const progress = fake.progressSource();
    await openSettingsDialog({ ...deps(true), progress });
    progress.send(make.progress());

    const options = dialog()?.querySelector(".tks-options");
    const strip = options?.querySelector(".tks-load");
    expect(strip?.getAttribute("data-tks-load")).toBe("loading");
    expect(strip?.nextElementSibling?.matches(`.${FIELD_ERROR}`)).toBe(true);
    dialog()?.close();
    expect(progress.listening).toBe(0);
  });

  it("closes on a click on the backdrop", async () => {
    await openSettingsDialog(deps(true));
    dialog()?.click();

    expect(host()).toBeNull();
  });

  it.each([
    [false, i18n.t("userscript_reload_note")],
    [true, undefined],
  ])("with live changes %s, notes %j about applying on reload", async (live, note) => {
    await openSettingsDialog(deps(live));
    expect(dialog()?.open).toBe(true);
    expect(dialog()?.querySelector(".tks-dialog-note")?.textContent).toBe(note);
  });
});
