import { fileURLToPath } from "node:url";
import type { BoundingBox, Page } from "puppeteer-core";
import { afterAll, beforeAll, describe, it } from "vitest";
import { toChipText } from "../../src/core/kinds/chip-text";
import type { KindId } from "../../src/core/kinds/id";
import { perKind } from "../../src/core/kinds/registry";
import type { SettingsPatch } from "../../src/core/settings/settings";
import { GENERAL_TAB, tabHash } from "../../src/core/ui/tab-id";
import { type ExtensionBrowser, launch } from "../e2e/browser";
import { found } from "../helpers/found";
import {
  alignBottom,
  atLeast,
  BADGE,
  BANNER,
  captureLocale,
  CHIP_PREVIEW,
  clear,
  COMPACT,
  HIDDEN_NOTICE,
  HOVER_CARD,
  hoverUntil,
  IDLE,
  ORDER_CARD,
  ORDER_HANDLE,
  popupPicture,
  sampleSettings,
  settingsPage,
  settle,
  STEAM_HOVER,
  STORE,
  storePage,
  WAIT,
  writeSettings,
} from "./capture";

// The README images and the GitHub social preview, each in a frame of docs/store/assets/. They
// run in a signed-out browser, so nothing shows an account, and in English, as the README is.
// The runbook is docs/store/screenshots.mdx.

/** The frame pages, and the images they make. */
const ASSETS = new URL("../../docs/store/assets/", import.meta.url);
/** Taller than the store size, so a list fits, at two device pixels per px. */
const SOURCE = { width: 1280, height: 1200, deviceScaleFactor: 2 } as const;
/** Tall enough for a whole settings tab. */
const SETTINGS = { ...SOURCE, height: 1600 } as const;

/** ARC Raiders: a developer's own AI report, three more tags and bright art. */
const APP = `${STORE}/app/1808500/`;
/** A publisher whose games share a list of images. */
const PUBLISHER = `${STORE}/publisher/rockstargames/`;

const RESULTS = "#search_resultsRows";
/** The screenshots under the game page's trailer, and which of them the image opens. */
const SCREENSHOTS = ".gamehighlight_desktopcarousel img[src*='/ss_']";
const SCREENSHOT = 3;
/** The game images in the publisher page's list, which has one game to a row. */
const LIST_IMAGE = "#RecommendationsRows .capsule";

/** The listed games, as their titles start: bright art, neighbors in other colors. */
const GAMES = [
  "Baldur's Gate 3",
  "Red Dead Redemption 2",
  "Hollow Knight",
  "Witchfire",
  "MONSTER HUNTER RISE",
  "Queen's Domain",
  "Pillars of Eternity",
];
/** How much of the results the hero takes, in px: the frame cuts the last row off. */
const HERO_LIST = 520;
/** Steam's header and store bar less some space above, and the columns the window shows, in px. */
const HERO_HEADER = { y: 16, height: 134 } as const;
const HERO_COLUMNS = { x: 26, width: 880 } as const;
/** A close-up's height by its width; the frame cuts off what runs past its edge. */
const TILE_RATIO = 0.65;

const locale = captureLocale();
const readme = locale.folder === "";
let browser: ExtensionBrowser;

/** Stores settings that filter nothing and tag Steam Deck Verified, with `changes` by kind. */
function use(changes: NonNullable<SettingsPatch["kinds"]> = {}): Promise<void> {
  const kinds = perKind(({ id }) => ({ filter: "off", ...changes[id] } as const));
  return writeSettings(browser, sampleSettings(), {
    locale: locale.setting,
    kinds: {
      ...kinds,
      deck: { ...kinds.deck, enabled: true, tagged: { pick: "one", facet: "verified" } },
    },
  });
}

/**
 * A search page that lists `games` in order. Each row is Steam's own, from a search for the game.
 * The extension tags it like any row Steam adds. Fails when no title starts with a game's name.
 */
async function resultsOf(games: readonly string[]): Promise<Page> {
  const page = await storePage(browser, locale, `${STORE}/search/`, SOURCE);
  await page.$eval(
    RESULTS,
    async (results, names, language) => {
      const rows = await Promise.all(names.map(async (name) => {
        const query = new URLSearchParams({ term: name, l: language });
        const answer = await fetch(`/search/results/?${query.toString()}`);
        const found = new DOMParser().parseFromString(await answer.text(), "text/html");
        const row = [...found.querySelectorAll("a.search_result_row")].find((node) =>
          node.querySelector(".title")?.textContent.startsWith(name) === true
        );
        if (row === undefined) {
          throw new Error(name);
        }
        return document.importNode(row, true);
      }));
      results.replaceChildren(...rows);
    },
    games,
    locale.steam,
  );
  await page.waitForNetworkIdle(IDLE);
  await atLeast(page, `${RESULTS} > a:has(.tks-chips)`, games.length);
  return page;
}

/** The listed games that carry `kind`, which its list filter acts on. */
function tagged(kind: KindId): string {
  return `${RESULTS} [data-tks-kinds~="${kind}"]`;
}

/** Where `selector` sits in the viewport. Fails when it is missing or not drawn. */
async function boxOf(page: Page, selector: string): Promise<BoundingBox> {
  const node = await page.waitForSelector(selector, WAIT);
  return found(await node?.boundingBox(), selector);
}

/** A PNG (base64) of the part of the page at `clip`. */
function picture(page: Page, clip: BoundingBox): Promise<string> {
  return page.screenshot({ type: "png", encoding: "base64", clip });
}

/**
 * Saves `file`: the page `frame` with `images` (base64 PNG) in it by element ID. A PNG has one
 * device pixel per px, the size GitHub takes.
 */
async function saveFramed(
  frame: "app" | "hero" | "social-preview" | "tile",
  file: `${string}.${"png" | "webp"}`,
  images: Readonly<Record<string, string>>,
): Promise<void> {
  const page = await browser.web(new URL(`${frame}.html`, ASSETS).href);
  const png = file.endsWith(".png");
  await page.setViewport(png ? { ...SOURCE, deviceScaleFactor: 1 } : SOURCE);
  for (const [id, image] of Object.entries(images)) {
    await page.$eval(`img#${id}`, async (node, data) => {
      node.src = `data:image/png;base64,${data}`;
      await node.decode();
    }, image);
  }
  const backdrop = found(await page.$(".backdrop"), frame);
  const path = fileURLToPath(new URL(file, ASSETS));
  await backdrop.screenshot(
    png ? { path, type: "png" } : { path, type: "webp", quality: 90, omitBackground: true },
  );
  await page.close();
}

/** Saves the close-up `name`: `width` px of the page from `x` and `y`. */
async function saveTile(page: Page, name: string, x: number, y: number, width: number) {
  await clear(page);
  await settle(page);
  const shot = await picture(page, { x, y, width, height: Math.round(width * TILE_RATIO) });
  await saveFramed("tile", `${name}.webp`, { shot });
  await page.close();
}

describe.skipIf(!readme)("readme", () => {
  beforeAll(async () => {
    browser = await launch("chromium", { locale: locale.browser });
  }, 120_000);

  afterAll(async () => {
    await browser.close();
  });

  // Only 3rd-party DRM is set to dim. Of these games, Monster Hunter Rise carries it.
  it("hero: the search results and the toolbar popup, for the README and GitHub", async () => {
    await use({ drm: { filter: "dim" } });
    const page = await resultsOf(GAMES);
    await atLeast(page, tagged("drm"), 1);
    const popup = await popupPicture(browser, SOURCE);
    await page.bringToFront();
    await clear(page);
    await settle(page);
    // Taken with the page at its top, where Steam's sticky bar covers no row. What sits between
    // the header and the results (the page title and the search form) is left out.
    const { y } = await boxOf(page, RESULTS);
    const header = await picture(page, { ...HERO_COLUMNS, ...HERO_HEADER });
    const list = await picture(page, { ...HERO_COLUMNS, y, height: HERO_LIST });
    const images = { header, list, popup };
    await saveFramed("hero", "hero.webp", images);
    await saveFramed("social-preview", "social-preview.png", images);
    await page.close();
  });

  it("app: a game page with the tag row and the banner", async () => {
    await use();
    const page = await storePage(browser, locale, APP, { ...SOURCE, height: 790 });
    await page.waitForSelector(BANNER, WAIT);
    // A trailer stops at any frame, so a screenshot takes its place.
    await page.waitForSelector(SCREENSHOTS, WAIT);
    await found((await page.$$(SCREENSHOTS))[SCREENSHOT], SCREENSHOTS).click();
    await page.mouse.move(0, 0);
    await page.waitForNetworkIdle(IDLE);
    await clear(page);
    await alignBottom(page, BANNER, 12);
    await settle(page);
    const shot = await page.screenshot({ type: "png", encoding: "base64" });
    await saveFramed("app", "app.webp", { page: shot });
    await page.close();
  });

  it("card: the hover card on a search row", async () => {
    await use();
    const page = await resultsOf(GAMES.slice(1));
    await hoverUntil(page, await page.$(BADGE), HOVER_CARD);
    const { y } = await boxOf(page, RESULTS);
    await saveTile(page, "card", 232, y, 680);
  });

  it("images: chips on a publisher's game images", async () => {
    await use();
    const page = await storePage(browser, locale, PUBLISHER, SOURCE);
    await atLeast(page, `${LIST_IMAGE} ${COMPACT}`, 3);
    const { x, y } = await boxOf(page, LIST_IMAGE);
    await saveTile(page, "images", x - 16, y - 14, 540);
  });

  it("hide: the line that counts hidden games, over a dimmed one", async () => {
    await use({ drm: { filter: "hide" }, earlyaccess: { filter: "dim" } });
    const page = await resultsOf(GAMES);
    await atLeast(page, tagged("earlyaccess"), 1);
    const { y } = await boxOf(page, HIDDEN_NOTICE);
    const { x } = await boxOf(page, RESULTS);
    await saveTile(page, "hide", x, y - 16, 720);
  });

  it("steam-card: chips at the end of Steam's own hover card", async () => {
    await use();
    const page = await resultsOf(GAMES);
    const row = `${RESULTS} > a`;
    await hoverUntil(page, await page.$(`${row} img`), `${STEAM_HOVER} .tks-chips`);
    const card = await boxOf(page, STEAM_HOVER);
    await saveTile(page, "steam-card", card.x - 200, card.y - 10, 600);
  });

  it("order: the tag order card", async () => {
    await use();
    const page = await settingsPage(browser, `options.html${tabHash(GENERAL_TAB)}`, SETTINGS);
    const card = await boxOf(page, ORDER_CARD);
    const handle = await boxOf(page, ORDER_HANDLE);
    await saveTile(page, "order", card.x, handle.y - 10, card.width);
  });

  it("chip: a tag's own chip text and its preview", async () => {
    // A person's own words, which no catalog holds
    const own = {
      chip: toChipText("chip", "Kernel AC"),
      chipCompact: toChipText("chipCompact", "KAC"),
    };
    await use({ kernel: own });
    const page = await settingsPage(browser, `options.html${tabHash("kernel")}`, SETTINGS);
    const preview = await boxOf(page, CHIP_PREVIEW);
    await saveTile(page, "chip", preview.x - 12, preview.y - 300, 621);
  });
});
