import type { HTTPRequest } from "puppeteer-core";
import { expect, it } from "vitest";
import { APP_PAGE_ORIGIN } from "../../src/core/detect/app-page";
import { GETITEMS_URL } from "../../src/core/detect/getitems";
import { TKS_NODE } from "../../src/core/scan/marks";
import {
  STORE_TAB_MESSAGE,
  STORE_TAB_OFF_ICON,
  STORE_TAB_OFF_MESSAGE,
} from "../../src/platform/extension/store-tab-icon";
import { WAIT, withBrowser } from "./browser";

// The power switch against a live store page (ADR 0036). Puppeteer reports a content script's
// requests on its page in Chromium, so this runs there. The control page records the messages
// that set the toolbar icon, as in store-tab.e2e.ts.

const STORE_HOME = `${APP_PAGE_ORIGIN}/`;
const POPUP = "options.html?context=popup";
const POWER = ".tks-power-button";
const HEARD_KEY = "tks-e2e-heard";
const TAB_KEY = "tks-e2e-tab";
/** A live store page takes a while to list its games. */
const LIVE_WAIT = { timeout: 30_000, interval: 250 };
/** How long a store page opened while off gets to send a lookup it should never send. */
const QUIET_MS = 5_000;

/** A lookup of ours: a GetItems call, or an app page fetched for the HTML fallback. */
function isLookup(request: HTTPRequest): boolean {
  const url = request.url();
  const appPage = request.resourceType() === "fetch" && url.startsWith(`${APP_PAGE_ORIGIN}/app/`);
  return url.startsWith(GETITEMS_URL) || appPage;
}

it("chromium: the power switch takes the tags off a store tab and back, icon included", () =>
  withBrowser("chromium", async (browser) => {
    const { page: control, api } = await browser.control();
    await control.evaluate(
      (ext, key, tabKey) => {
        ext.runtime.onMessage.addListener((message: unknown, sender) => {
          sessionStorage.setItem(key, `${sessionStorage.getItem(key) ?? ""}${String(message)}\n`);
          sessionStorage.setItem(tabKey, String(sender.tab?.id));
        });
      },
      api,
      HEARD_KEY,
      TAB_KEY,
    );
    /** The last message the control page heard. */
    const lastMessage = async (): Promise<string | undefined> =>
      (await control.evaluate((key) => sessionStorage.getItem(key) ?? "", HEARD_KEY))
        .split("\n")
        .filter((line) => line !== "")
        .at(-1);

    const store = await browser.web(STORE_HOME);
    let lookups = 0;
    store.on("request", (request) => {
      lookups += isLookup(request) ? 1 : 0;
    });
    /** Our nodes on the page, and the elements that carry a mark of ours, the root included. */
    const drawn = () =>
      store.evaluate((selector) => {
        const marked = [...document.querySelectorAll("*")].filter((node) =>
          [...node.attributes].some((each) => each.name.startsWith("data-tks-"))
        );
        return document.querySelectorAll(selector).length + marked.length;
      }, TKS_NODE);
    await expect.poll(drawn, LIVE_WAIT).toBeGreaterThan(0);
    expect(await lastMessage()).toBe(STORE_TAB_MESSAGE);

    const popup = await browser.open(POPUP);
    await popup.locator(POWER).click();
    await expect.poll(drawn, WAIT).toBe(0);
    await expect.poll(lastMessage, WAIT).toBe(STORE_TAB_OFF_MESSAGE);

    // A store page that opens while the switch is off looks nothing up and draws nothing
    lookups = 0;
    await store.reload();
    await store.evaluate(() => {
      scrollTo(0, document.body.scrollHeight / 2);
    });
    await new Promise((resolve) => setTimeout(resolve, QUIET_MS));
    expect([lookups, await drawn(), await lastMessage()]).toStrictEqual([
      0,
      0,
      STORE_TAB_OFF_MESSAGE,
    ]);

    await popup.locator(POWER).click();
    await expect.poll(drawn, LIVE_WAIT).toBeGreaterThan(0);
    await expect.poll(lastMessage, WAIT).toBe(STORE_TAB_MESSAGE);

    // The dimmed icon's paths load, as the manifest's default does
    const tab = Number(await control.evaluate((key) => sessionStorage.getItem(key), TAB_KEY));
    await expect(
      control.evaluate(
        async (ext, tabId, path) => {
          await ext.action.setIcon({ tabId, path });
        },
        api,
        tab,
        STORE_TAB_OFF_ICON,
      ),
    ).resolves.toBeUndefined();
  }));
