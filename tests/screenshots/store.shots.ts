import type { ElementHandle, Page } from "puppeteer-core";
import { afterAll, beforeAll, expect, it } from "vitest";
import { SHIPPED_CATALOGS } from "../../src/core/i18n/shipped";
import { createI18n } from "../../src/core/i18n/t";
import { toChipText } from "../../src/core/kinds/chip-text";
import type { KindId } from "../../src/core/kinds/id";
import { KIND_BY_ID } from "../../src/core/kinds/registry";
import type { Settings, SettingsPatch } from "../../src/core/settings/settings";
import { keyText } from "../../src/core/ui/kind-keys";
import { GENERAL_TAB, tabHash } from "../../src/core/ui/tab-id";
import { type ExtensionBrowser, launch } from "../e2e/browser";
import {
  alignBottom,
  captureLocale,
  captureProfile,
  countOf,
  densestFrame,
  hideQueueReasons,
  hoverUntil,
  overlayPopup,
  rejectCookies,
  restoreSampleConfig,
  reveal,
  revealBelowNav,
  sampleSettings,
  save,
  scrollPast,
  settingsPage,
  settle,
  STEAM_HEADER,
  storePage,
  WAIT,
  wheelUntil,
  writeSettings,
} from "./capture";

// The store screenshots in upload order: the Chrome Web Store takes the first five, AMO and the
// README take them all. Each shot checks that what it shows is on the page before it saves, so
// drifted Steam data fails the run instead of saving a thin image. Shots 06 to 10 need the
// signed-in profile copy. The runbook is docs/store/screenshots.mdx.

const STORE = "https://store.steampowered.com";
const SEARCH = `${STORE}/search/?term=Electronic+Arts`;
/**
 * Game pages for the app shot, best first: PUBG and inZOI carry an AI disclosure with a developer
 * note, Delta Force and Apex Legends several other tags. The shot takes the first the account does
 * not own.
 */
const APPS = [578080, 2456740, 2507950, 1172470].map((id) => `${STORE}/app/${id}/`);
const HOME = `${STORE}/`;
const WISHLIST = `${STORE}/wishlist/`;

/** The kind whose tab the last settings shot opens: it has values to tag and chip text. */
const KIND_TAB: KindId = "deck";

const BADGE = ".tks-badge";
const COMPACT = ".tks-compact";
const CHIPS = ".tks-chips";
const HOVER_CARD = ">>> .tks-hovercard";
const HIDDEN_NOTICE = ">>> .tks-list-notice-text";
const BANNER = ">>> .tks-banner-host";
const TAG_SECTION = ".tks-tag-section-label";
/** Steam's "already in your library" bar on a game the account owns. */
const OWNED = ".game_area_already_owned";
const ORDER_HANDLE = ".tks-order-handle";
const ORDER_CARD = ".tks-card:has(.tks-order-handle)";
/** The open tab's preview: every tag's panel is in the page, and only one is shown. */
const CHIP_PREVIEW = "[role=tabpanel]:not([hidden]) .tks-chip-preview";
const POPUP = ".tks-options";
/** The toolbar popup's page; the last parameter keeps it apart from the harness's control tab. */
const POPUP_PAGE = "options.html?context=popup&capture";
/** The popup's load strip once every game on the store tab under it has an answer. */
const LOAD_DONE = ".tks-load[data-tks-load=done]";
/** Steam's own game hover card once its scripted fade-in has ended. */
const STEAM_HOVER = "#global_hover:not([style*='opacity: 0'])";
const DECK_ROW = "#home_deck_content";
const QUEUE = "[role=dialog]";
const QUEUE_CHIPS = `${QUEUE} .tks-chips`;

/** How far the densest-frame search wheels through a page, and the chips it must find. */
const SEARCH_STEPS = 12;
const WISHLIST_STEPS = 40;
const LAZY_STEPS = 20;
/** How many queue games the queue shot skips, at most, to find one with chips. */
const QUEUE_STEPS = 10;
const SEARCH_CHIPS = 4;
const WISHLIST_CHIPS = 3;

const locale = captureLocale();
const signedOut = captureProfile() === undefined;
const { queueWidget, calendarWidget } = locale;

/** The chip text that shot's preview shows, as a person would type it into the fields. */
const KIND_TAB_CHIP = {
  chip: toChipText(
    "chip",
    keyText(createI18n(SHIPPED_CATALOGS, locale.setting), KIND_BY_ID[KIND_TAB]).label,
  ),
  // A person's own short text for the compact chip, which no catalog holds
  chipCompact: toChipText("chipCompact", "SD"),
};
let browser: ExtensionBrowser;
let base: Settings;

/** Stores the sample settings in the capture locale with `patch` on top. */
function use(patch: SettingsPatch = {}): Promise<void> {
  return writeSettings(browser, base, { ...patch, locale: locale.setting });
}

/** Waits until at least `least` elements match `selector`. */
async function atLeast(page: Page, selector: string, least: number): Promise<void> {
  await page.waitForFunction(
    (css, min) => document.querySelectorAll(css).length >= min,
    WAIT,
    selector,
    least,
  );
}

/** Whether the queue game in the frame shows chips; the other slides sit off screen. */
function queueShowsChips(page: Page): Promise<boolean> {
  return page.evaluate(
    (css) =>
      [...document.querySelectorAll(css)].some((node) => {
        const box = node.getBoundingClientRect();
        const framed = box.height > 0 && box.left >= 0 && box.right <= window.innerWidth;
        return framed && node.children.length > 0;
      }),
    QUEUE_CHIPS,
  );
}

/** The chip group with the most chips in the upper part of the frame, so a card fits below. */
async function fullestChips(page: Page): Promise<ElementHandle> {
  const rows = await page.$$(CHIPS);
  const sizes = await Promise.all(
    rows.map((row) =>
      row.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const fits = box.height > 0 && box.top > 0 && box.top < window.innerHeight * 0.6;
        return fits ? node.children.length : 0;
      })
    ),
  );
  const most = Math.max(0, ...sizes);
  const row = rows[sizes.indexOf(most)];
  if (most === 0 || row === undefined) {
    throw new Error(CHIPS);
  }
  return row;
}

/** The search results, wheeled to the frame with the most chips. */
async function searchAtFullest(): Promise<Page> {
  const page = await storePage(browser, locale, SEARCH);
  await atLeast(page, BADGE, 6);
  expect(await densestFrame(page, SEARCH_STEPS)).toBeGreaterThanOrEqual(SEARCH_CHIPS);
  return page;
}

/** The first game page in `APPS` for a game the account does not own. */
async function unownedApp(): Promise<Page> {
  for (const url of APPS) {
    const page = await storePage(browser, locale, url);
    if ((await countOf(page, OWNED)) === 0) {
      return page;
    }
    await page.close();
  }
  throw new Error(OWNED);
}

/**
 * Opens the toolbar popup in a background tab. The popup reports the load of the active tab, so
 * it shows the store page under it, as it does when its button is clicked.
 */
async function popupOver(): Promise<Page> {
  const { page } = await browser.control();
  return browser.openedBy(POPUP_PAGE, async () => {
    await page.evaluate(async (path) => {
      await chrome.tabs.create({ url: chrome.runtime.getURL(path), active: false });
    }, POPUP_PAGE);
  });
}

beforeAll(async () => {
  base = sampleSettings();
  browser = await launch("chromium", { locale: locale.browser, profile: captureProfile() });
  await restoreSampleConfig(browser);
}, 120_000);

afterAll(async () => {
  await browser.close();
});

// The sample config dims some tags and hides others, so the results show both with the notice.
it("01-search: chips, dimmed and hidden games, and a hover card", async () => {
  await use();
  const page = await searchAtFullest();
  await page.waitForSelector(HIDDEN_NOTICE, WAIT);
  await rejectCookies(page);
  await hoverUntil(page, await (await fullestChips(page)).$(":scope > *"), HOVER_CARD);
  await settle(page);
  await save(page, locale, "01-search");
  await page.close();
});

it("02-app: the banner and the tag row on a game page", async () => {
  await use();
  const page = await unownedApp();
  await page.waitForSelector(BANNER, WAIT);
  await page.waitForSelector(TAG_SECTION, WAIT);
  // The banner ends the frame; the tag row and the game's details sit above it.
  await alignBottom(page, BANNER);
  await save(page, locale, "02-app");
  await page.close();
});

it("03-home: badges on capsules and the toolbar popup", async () => {
  await use();
  const page = await storePage(browser, locale, HOME);
  await atLeast(page, COMPACT, 6);
  const popup = await popupOver();
  await popup.waitForSelector(LOAD_DONE, WAIT);
  // A tab in the background draws no frames, so the popup comes to the front for its picture.
  await popup.bringToFront();
  const panel = await popup.waitForSelector(POPUP, WAIT);
  const png = await panel?.screenshot({ type: "png", encoding: "base64" });
  await popup.close();
  expect(png).toBeDefined();
  await scrollPast(page, STEAM_HEADER);
  await overlayPopup(page, png ?? "");
  await save(page, locale, "03-home");
  await page.close();
});

it("04-settings: General with the tag order", async () => {
  await use();
  const page = await settingsPage(browser, `options.html${tabHash(GENERAL_TAB)}`);
  expect(await countOf(page, ORDER_HANDLE)).toBe(base.order.length);
  await reveal(page, ORDER_CARD, "start");
  await save(page, locale, "04-settings");
  await page.close();
});

it("05-tag: a tag's own tab with its values and chip text", async () => {
  await use({ kinds: { [KIND_TAB]: KIND_TAB_CHIP } });
  const page = await settingsPage(browser, `options.html${tabHash(KIND_TAB)}`);
  await reveal(page, CHIP_PREVIEW, "end");
  await save(page, locale, "05-tag");
  await page.close();
});

it.skipIf(signedOut)(
  "06-queue: chips in the discovery queue opened from the store home",
  async () => {
    await use();
    const page = await storePage(browser, locale, HOME);
    const widget = `::-p-text(${queueWidget})`;
    await wheelUntil(page, widget, LAZY_STEPS);
    await page.locator(widget).setTimeout(WAIT.timeout).click();
    await page.waitForSelector(QUEUE, { ...WAIT, visible: true });
    await page.waitForNetworkIdle({ idleTime: 1_500, timeout: WAIT.timeout });
    // The queue starts at whatever game Steam picks; move on until one shows chips.
    for (let step = 0; step < QUEUE_STEPS && !(await queueShowsChips(page)); step += 1) {
      await page.keyboard.press("ArrowRight");
      await page.waitForNetworkIdle({ idleTime: 1_500, timeout: WAIT.timeout });
    }
    expect(await queueShowsChips(page)).toBe(true);
    await hideQueueReasons(page, locale.queueReasons);
    await settle(page);
    await save(page, locale, "06-queue");
    await page.close();
  },
);

it.skipIf(signedOut)("07-wishlist: the wishlist frame with the most chips", async () => {
  await use();
  const page = await storePage(browser, locale, WISHLIST);
  await atLeast(page, BADGE, 1);
  expect(await densestFrame(page, WISHLIST_STEPS)).toBeGreaterThanOrEqual(WISHLIST_CHIPS);
  await settle(page);
  await save(page, locale, "07-wishlist");
  await page.close();
});

it.skipIf(signedOut)(
  "08-calendar: badges on the home page's personal calendar",
  async () => {
    await use();
    const page = await storePage(browser, locale, HOME);
    const widget = `::-p-text(${calendarWidget})`;
    await wheelUntil(page, widget, LAZY_STEPS);
    await revealBelowNav(page, widget);
    await save(page, locale, "08-calendar");
    await page.close();
  },
);

// A signed-out run stops at 05: saving 09 or 10 after skipping 06 to 08 leaves a gap the checker
// rejects.
it.skipIf(signedOut)("09-deck: badges on the home page's Steam Deck row", async () => {
  await use();
  const page = await storePage(browser, locale, HOME);
  await wheelUntil(page, DECK_ROW, LAZY_STEPS);
  await revealBelowNav(page, DECK_ROW);
  await save(page, locale, "09-deck");
  await page.close();
});

// Steam opens its own hover card for a search row's image; the chips end the card's app block.
it.skipIf(signedOut)("10-hover: chips at the end of Steam's game hover card", async () => {
  await use();
  const page = await searchAtFullest();
  const appid = await (await fullestChips(page)).evaluate((node) =>
    node.closest("[data-ds-appid]")?.getAttribute("data-ds-appid")
  );
  if (typeof appid !== "string") {
    throw new Error(CHIPS);
  }
  // The card is taller than half the frame, so its row sits right under the store bar.
  const host = `[data-ds-appid="${appid}"]`;
  await revealBelowNav(page, host);
  // The card keeps a hidden block per game hovered before, so the wait names this game's block.
  await hoverUntil(
    page,
    await page.$(`${host} img`),
    `${STEAM_HOVER} #hover_app_${appid} .tks-chips`,
  );
  await save(page, locale, "10-hover");
  await page.close();
});
