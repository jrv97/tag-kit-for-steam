import { describe, expect, it } from "vitest";
import { make } from "../../../tests/helpers/factory";
import type { FakeStorePage } from "../../../tests/helpers/fake-store-tab";
import { fake } from "../../../tests/helpers/fakes";
import { nextTask } from "../../../tests/helpers/tasks";
import type { JsonValue } from "../../core/json";
import { encodeSettings } from "../../core/settings/settings";
import { SETTINGS_KEY, UI_STATE_KEY } from "../../core/storage-keys";
import { announceStoreTab } from "./store-tab";
import { STORE_TAB_MESSAGE, STORE_TAB_OFF_MESSAGE } from "./store-tab-icon";

/** A store tab whose announcement runs over fakes, with `stored` as its settings. */
async function openTab(options: {
  readonly prerendering?: boolean;
  readonly fails?: boolean;
  readonly stored?: JsonValue;
} = {}) {
  const page = fake.storePage({ prerendering: options.prerendering ?? false });
  const sender = fake.sender({ fails: options.fails ?? false });
  const area = fake.area();
  const changes = fake.changes();
  if (options.stored !== undefined) {
    await area.set({ [SETTINGS_KEY]: options.stored });
  }
  announceStoreTab(page, { area, onChanged: changes.subscribe, send: sender.send });
  /** Stores the switch in `enabled`, as the settings page does, and reports the change. */
  const turn = (enabled: boolean): void => {
    const value = encodeSettings(make.settings({ enabled }));
    void area.set({ [SETTINGS_KEY]: value });
    changes.fire({ [SETTINGS_KEY]: { newValue: value } });
  };
  return { page, sender, changes, turn };
}

const off = encodeSettings(make.settings({ enabled: false }));

describe("announceStoreTab", () => {
  it.each<readonly [string, boolean, (page: FakeStorePage) => void, number]>([
    ["at once on a page in view", false, () => undefined, 1],
    ["once through the first pageshow", false, (page) => {
      page.pageshow(false);
    }, 1],
    ["again on a return from the back/forward cache", false, (page) => {
      page.pageshow(true);
    }, 2],
    ["never while the page prerenders", true, () => undefined, 0],
    ["once a prerendered page comes into view", true, (page) => {
      page.show();
    }, 1],
  ])("names the tab %s", async (_name, prerendering, act, expected) => {
    const { page, sender } = await openTab({ prerendering });
    act(page);
    await nextTask();
    expect(sender.messages).toHaveLength(expected);
  });

  it.each<readonly [string, JsonValue | undefined, string]>([
    ["on with nothing stored", undefined, STORE_TAB_MESSAGE],
    ["on with the switch on", encodeSettings(make.settings()), STORE_TAB_MESSAGE],
    ["off with the switch off", off, STORE_TAB_OFF_MESSAGE],
  ])("says the switch is %s", async (_name, stored, expected) => {
    const { sender } = await openTab(stored === undefined ? {} : { stored });
    await nextTask();
    expect(sender.messages).toStrictEqual([expected]);
  });

  it.each<readonly [string, boolean, string, number]>([
    ["names the tab again on a change to the settings", false, SETTINGS_KEY, 2],
    ["leaves a change to another key alone", false, UI_STATE_KEY, 1],
    ["waits out a change while the page prerenders", true, SETTINGS_KEY, 0],
  ])("%s", async (_name, prerendering, key, expected) => {
    const { sender, changes } = await openTab({ prerendering });
    changes.fire({ [key]: { newValue: off } });
    await nextTask();
    expect(sender.messages).toHaveLength(expected);
  });

  it("ends on the state of the last of quick flips", async () => {
    const { sender, turn } = await openTab();
    turn(false);
    turn(true);
    turn(false);
    await nextTask();
    expect(sender.messages.at(-1)).toBe(STORE_TAB_OFF_MESSAGE);
  });

  it("lets a lost message go quietly and still sends the next", async () => {
    const { sender, turn } = await openTab({ fails: true });
    turn(false);
    await nextTask();
    expect(sender.messages).toStrictEqual([STORE_TAB_MESSAGE, STORE_TAB_OFF_MESSAGE]);
  });
});
