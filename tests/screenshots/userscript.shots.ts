import { readFile } from "node:fs/promises";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { afterAll, beforeAll, expect, it } from "vitest";
import { SHIPPED_CATALOGS } from "../../src/core/i18n/shipped";
import { createI18n } from "../../src/core/i18n/t";
import { applyPatch, encodeSettings } from "../../src/core/settings/settings";
import { SETTINGS_KEY } from "../../src/core/storage-keys";
import { found } from "../helpers/found";
import { captureLocale, sampleSettings, save, settle, storePage, WAIT } from "./capture";

// The userscript's own screenshots, for its Greasy Fork page: the built script runs on a live
// store page over stand-ins for the script manager's API. They run signed out, so no account
// shows. The runbook is docs/store/screenshots.mdx.

const SEARCH = "https://store.steampowered.com/search/?filter=topsellers";
const SCRIPT = new URL("../../dist/userscript/tag-kit-for-steam.user.js", import.meta.url);
/** The event that stands for a click on a script manager's menu entry, by caption. */
const MENU = "tks-menu:";
const DIALOG = ">>> dialog[open]";
/** The dialog's load strip once every game on the page has an answer. */
const LOAD_DONE = ">>> .tks-load[data-tks-load=done]";
const TAG_TAB = ">>> [role=tab][data-tks-tab=ai]";
const CHIPS = ".tks-chips";
const PRICES = ".search_price_discount_combined";

const capture = captureLocale();
const locale = { ...capture, folder: `../userscript/${capture.folder}` };
const i18n = createI18n(SHIPPED_CATALOGS, locale.setting);
let browser: Browser;

/** Opens an address in a new tab, as `storePage` asks for it. */
async function web(address: string): Promise<Page> {
  const page = await browser.newPage();
  await page.goto(address);
  return page;
}

/** Opens the top sellers and runs the userscript on it with the sample settings. */
async function searchWithScript(): Promise<Page> {
  const page = await storePage({ web }, locale, SEARCH);
  const settings = encodeSettings(applyPatch(sampleSettings(), { locale: locale.setting }));
  await page.evaluate(
    (key, value, menu) => {
      const values = new Map([[key, value]]);
      Object.assign(globalThis, {
        GM: {
          getValue: (name: string) => Promise.resolve(values.get(name)),
          setValue: (name: string, next: typeof value) => Promise.resolve(values.set(name, next)),
          deleteValue: (name: string) => Promise.resolve(values.delete(name)),
          listValues: () => Promise.resolve([...values.keys()]),
          registerMenuCommand: (caption: string, run: () => void) => {
            document.addEventListener(menu + caption, run);
            return Promise.resolve();
          },
        },
        GM_addValueChangeListener: () => 0,
      });
    },
    SETTINGS_KEY,
    settings,
    MENU,
  );
  await page.evaluate(await readFile(SCRIPT, "utf8"));
  await page.waitForSelector(CHIPS, WAIT);
  // Prices give away the region the shots are taken in
  await page.addStyleTag({ content: `${PRICES} { visibility: hidden; }` });
  return page;
}

/** Picks a menu entry by its caption and waits for the dialog with every game loaded. */
async function pick(page: Page, caption: string): Promise<void> {
  await page.evaluate((type) => document.dispatchEvent(new Event(type)), MENU + caption);
  await page.waitForSelector(DIALOG, WAIT);
  await page.waitForSelector(LOAD_DONE, WAIT);
}

beforeAll(async () => {
  browser = await puppeteer.launch({
    executablePath: found(process.env["TKS_CHROMIUM_BIN"], "TKS_CHROMIUM_BIN"),
    headless: true,
    args: [`--lang=${locale.browser}`],
  });
});

afterAll(async () => {
  await browser.close();
});

it("userscript 01-quick-settings", async () => {
  const page = await searchWithScript();
  await pick(page, i18n.t("userscript_menu_quick"));
  await settle(page);
  await save(page, locale, "01-quick-settings");
});

it("userscript 02-settings", async () => {
  const page = await searchWithScript();
  await pick(page, i18n.t("userscript_menu_settings"));
  const tab = await page.waitForSelector(TAG_TAB, WAIT);
  await tab?.click();
  expect(await tab?.evaluate((node) => node.getAttribute("aria-selected"))).toBe("true");
  await settle(page);
  await save(page, locale, "02-settings");
});
