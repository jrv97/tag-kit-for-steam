import { expect, it } from "vitest";
import { encodeBackup } from "../../src/core/backup/format";
import { releaseNotesUrl } from "../../src/core/feedback-links";
import { RELEASE_KEY } from "../../src/core/storage-keys";
import { BACKUPS_TAB, tabHash } from "../../src/core/ui/tab-id";
import { make } from "../helpers/factory";
import { englishI18n, spanishI18n } from "../helpers/i18n";
import { ENGINES, type ExtensionBrowser, launch, WAIT, withBrowser } from "./browser";

const i18n = englishI18n();

it.each(ENGINES)("%s: a restore that changes the language keeps its report", async (engine) => {
  const contents = make.backup.contents({ settings: make.settings({ locale: "es" }) });
  await withBrowser(engine, async (browser) => {
    const page = await browser.open(`options.html${tabHash(BACKUPS_TAB)}`);
    await page.locator('button[data-tks-backup="pick"]').click();
    const input = await page.waitForSelector("input[type=file]");
    expect(input).not.toBeNull();
    // Gecko's driver cannot set files on an extension page, so the page picks one itself
    await input?.evaluate((node, text) => {
      const picked = new DataTransfer();
      picked.items.add(new File([text], "backup.json", { type: "application/json" }));
      node.files = picked.files;
      node.dispatchEvent(new Event("change"));
    }, encodeBackup(contents));
    await page.locator('button[data-tks-backup="confirm"]').click();
    // Only the reloaded page speaks Spanish, so the poll waits out the reload
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            document.querySelector('[aria-labelledby$="-backup"] .tks-card-status')?.textContent
          ),
        WAIT,
      )
      .toBe(spanishI18n().plural("notice_backup_restored", 0));
  });
});

// Firefox refuses to resize an extension page, so the window size is set in Chromium only.
it.each(
  [
    ["tall", make.viewport.tall, false],
    ["short", make.viewport.short, true],
  ] as const,
)(
  "chromium: in a %s window the page stays put and General scrolls only when it overflows",
  async (_name, viewport, panelScrolls) => {
    const browser = await launch("chromium");
    try {
      const page = await browser.open("options.html");
      await page.setViewport(viewport);
      const panel = await page.waitForSelector('[role=tabpanel][id$="-panel-general"]');
      const scrolls = await panel?.evaluate((node) => ({
        page: document.documentElement.scrollHeight > innerHeight,
        panel: node.scrollHeight > node.clientHeight,
      }));
      expect(scrolls).toEqual({ page: false, panel: panelScrolls });
    } finally {
      await browser.close();
    }
  },
);

it.each(ENGINES)("%s: the popup's gear opens the settings page", async (engine) => {
  const browser = await launch(engine);
  try {
    const popup = await browser.open("options.html?context=popup");
    const settings = await browser.openedBy(
      "options.html",
      () => popup.locator(`a[aria-label="${i18n.t("options_all_settings")}"]`).click(),
    );
    await settings.waitForSelector("[role=tablist]");
    expect(await settings.title()).toBe(i18n.t("ext_name"));
  } finally {
    await browser.close();
  }
});

/** Clicks the popup's DRM row in the frame that draws it, before the form has read storage. */
function clickDrmRowAtOnce(): void {
  new MutationObserver((_records, observer) => {
    const link = document.querySelector('a[data-tks-open-tab="drm"]');
    if (link instanceof HTMLElement) {
      observer.disconnect();
      link.click();
    }
  }).observe(document, { childList: true, subtree: true });
}

it("chromium: a popup row clicked at once opens the settings at its tab", async () => {
  const browser = await launch("chromium");
  try {
    const settings = await browser.openedBy(
      "options.html",
      () => browser.visit("options.html?context=popup", clickDrmRowAtOnce),
    );
    await settings.waitForSelector('[role=tab][data-tks-tab="drm"][aria-selected="true"]');
  } finally {
    await browser.close();
  }
});

/**
 * What one open of the popup shows: whether the intro draws and where the release link points. A
 * query of its own keeps Gecko from handing back the control page, which has the popup's address.
 */
async function popupNotice(browser: ExtensionBrowser) {
  const popup = await browser.open(`options.html?context=popup&open=${make.text.token()}`);
  await popup.waitForSelector(".tks-options-version");
  const seen = await popup.evaluate(() => ({
    intro: document.querySelector(".tks-intro") !== null,
    notes: document.querySelector(".tks-options-version a")?.getAttribute("href"),
  }));
  await popup.close();
  return seen;
}

it.each(ENGINES)("%s: the popup says once that it installed and once that it updated", async (
  engine,
) => {
  const browser = await launch(engine);
  try {
    // The settings page comes first and leaves the popup's notice alone
    const page = await browser.open("options.html");
    await page.waitForSelector("[role=tablist]");
    await page.close();
    const first = await popupNotice(browser);
    const again = await popupNotice(browser);
    const { page: control, api } = await browser.control();
    const version = await control.evaluate(
      async (ext, key, older) => {
        await ext.storage.local.set({ [key]: older });
        return ext.runtime.getManifest().version;
      },
      api,
      RELEASE_KEY,
      make.text.token(),
    );
    const updated = await popupNotice(browser);
    const plain = { intro: false };
    expect([first, again, updated, await popupNotice(browser)]).toEqual([
      { intro: true },
      plain,
      { intro: false, notes: releaseNotesUrl(version) },
      plain,
    ]);
  } finally {
    await browser.close();
  }
});
