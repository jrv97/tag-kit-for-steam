<p align="center">
  <img
    src="assets/icons/mark-purple.svg"
    alt="Tag Kit for Steam logo: a purple Steam badge with a tag at its lower right"
    width="96"
    height="96"
  >
</p>

# Tag Kit for Steam

Tag Kit for Steam is a browser extension for Chrome, Edge and Firefox that tags games on the Steam store with what Steam's own data says about them.

It also runs in other Chromium-based browsers and as a userscript in Tampermonkey and Violentmonkey. It tags AI Generated Content Disclosure, Anti-Cheat (Kernel Level flagged separately), 3rd-party DRM, 3rd-Party Account, 3rd-party EULA, PvP, In-App Purchases, Valve's Steam Deck and Steam Machine compatibility ratings, Family Sharing as Steam's features list it, and Early Access.

> Status: published on the Chrome Web Store, Firefox Add-ons and Greasy Fork (links under [Install](#install)). [Releases](https://github.com/jrv97/tag-kit-for-steam/releases) are on GitHub.

The extension only reads what Steam's store data and developers report there, and sends no reports anywhere.

## Why

Steam's Next Fests are, I kid you not, some of my favorite times of the year. Each time, I try the demos but never get to play as many as I'd like, and I still browse every corner of the fest and wishlist a bunch of games.

Browsing a whole fest has gotten harder. The June 2026 fest listed [almost 5,000 demos](https://www.gamespot.com/articles/the-number-of-steam-next-fest-demos-this-month-is-too-damn-high/). The October one listed [about 7,000](https://www.gamespot.com/articles/ai-slop-presents-a-much-bigger-problem-than-just-flooding-steam-next-fest/), and GameSpot reported fans calling it the worst yet for games made with generative AI. In November 2026, Valve [canceled the February 2027 fest](https://www.gamespot.com/articles/februarys-steam-next-fest-canceled-after-recent-dumpster-fire/), citing the growth in games on Steam and backlogs in review and onboarding. One studio [called off a public playtest](https://www.gamespot.com/articles/ai-slop-presents-a-much-bigger-problem-than-just-flooding-steam-next-fest/) for fear that AI tools would clone its game before launch. With that many demos, I can't open every page to check what a developer disclosed.

More often than I'd like, a game looks great until I find out it leans heavily on generative AI for its creative work, from gameplay design to art and music. For me personally, that is where I draw the line: creative work done with AI is a hard stop.

I couldn't find an extension that covered every corner of the store and let me preview and review what a developer reported right from the list, without opening the game's page. So I built one. I know this is "querer ponerle puertas al campo" (trying to put doors on an open field), but it's the best I can do, and more importantly, it's fun :)

Once I got that working in place, I thought "why not also flag all the other annoying stuff I keep checking manually like KLAC and 3rd-party accounts?". If you browse the store the same way, I hope you find it useful too :)

## What it does

Tag Kit adds chips to Steam store items for the tags you switch on. Hovering or tabbing to a chip opens a card that names each tag in Steam's words and names its source. Each tag also has a list filter that can dim or hide the games that carry it.

| Tag, in Steam's words                  | Chip                                        | Source    | Starts               |
| -------------------------------------- | ------------------------------------------- | --------- | -------------------- |
| AI Generated Content Disclosure        | AI                                          | Developer | On                   |
| Early Access Game                      | Early Access                                | Developer | On, no banner entry  |
| Family Sharing                         | Family Sharing, No Family Sharing           | Valve     | Off, no banner entry |
| In-App Purchases                       | IAP                                         | Developer | Off                  |
| Incorporates 3rd-party DRM             | DRM                                         | Developer | On                   |
| PvP                                    | PvP                                         | Developer | Off                  |
| Requires 3rd-Party Account             | Account                                     | Developer | On                   |
| Requires agreement to a 3rd-party EULA | EULA                                        | Developer | On                   |
| Steam Deck Compatibility               | Deck and the rating, as in Deck Unsupported | Valve     | Off, no banner entry |
| Steam Machine Compatibility            | Steam Machine and the rating                | Valve     | Off, no banner entry |
| Uses Anti-Cheat Software               | Anti-Cheat                                  | Developer | On                   |
| Uses Kernel Level Anti-Cheat           | KLAC                                        | Developer | On                   |

"No Family Sharing" shows only for a paid game whose feature list leaves Family Sharing out, and its card names that list as the source. A chip shows what Steam's data says. A game without the AI chip carries no claim either way: developers report their AI use themselves.

<details>
<summary>Tag details</summary>

- AI Generated Content Disclosure: the card and the banner quote the developer's report verbatim and name any AI service they listed.
- Steam Deck and Steam Machine: Valve rates a game Verified, Playable or Unsupported on each device. A game Valve has not rated gets no chip.
- Family Sharing: Valve computes each game's feature list. "Family Sharing" shows when the list holds it. "No Family Sharing" shows for a paid game whose list leaves it out, and its card reads "Family Sharing is not supported for this game" and "According to the features Steam lists for this game". Free games, DLC, demos and games whose features Steam does not send never get that value. The banner keeps Steam's words, "Family Sharing not Available".
- Early Access: the card shows Steam's line "Early Access Game", the developer's note on the plan and the release date. On the game's own page it adds the date of the developer's latest update post.

</details>

### Where chips show

- Search, wishlist and DLC rows: up to three chips after the game's name, then a +N chip for the rest.
- Game images on the home page, sale pages such as Next Fest, tag and category hubs, and developer and publisher pages: up to two chips in the corner, then +N, in the style of Steam's deal labels.
- Search suggestions: up to two chips.
- Steam's own hover card for a game: a chip for every tag the game carries.
- The discovery queue: chips beside the game, next to Steam's own details.
- A game's store page: a row of chips under Steam's tags, and a banner that quotes the developer's AI report and lists the game's other tags.
- A package or bundle page: a line at the top for each tag, for example "AI Generated Content Disclosure: 2 of 5 games".

### For each tag you choose

- Whether the tag is on, and whether it shows a chip and a banner entry.
- Its list filter, Show at first. Show leaves lists as they are, Dim fades the games that carry the tag, and Hide removes them. When a game carries several tags, the strongest filter wins.
- Its chip text in your own words, with a shorter one for game images narrower than 400 pixels.
- Its color (experimental) for the chip, the banner entry and the hover card.
- For Steam Deck and Steam Machine, the one rating to tag, Unsupported at first. Its chips and list filter act on that rating only.
- For Family Sharing, which values to tag, only "Not Available" at first.

### Demos, ignoring and backup

- A demo shows the tags of its full game, marked "Declared for the full game", or "For the full game" for what Valve states. A tag the demo declares itself shows as its own. DLC keep their own tags.
- You can ignore a game you consider a false flag, for one tag or for all tags, and its DLC follow it. You can also ignore a developer or a publisher from the banner, each role on its own, and undo it in the settings.
- A JSON backup file on your device holds your settings and ignore lists and restores them after you confirm, from the options page or the userscript dialog. One file works in both.

### On the store

![Steam search results where rows carry chips such as No Family Sharing, Account, EULA and +1 after the game's name, dimmed rows are faded, and a panel under one row names its tags in Steam's words](docs/store/screenshots/01-search.png)

Hovering or tabbing to a chip in search results opens a panel in the style of Steam's game hover.

![A game's store page with a tag row under Steam's tags and a purple banner that quotes the developer's AI Generated Content Disclosure, lists the game's other tags and ends with an Ignore tags for this game button](docs/store/screenshots/02-app.png)

"Ignore this game" in the banner stops the chips and the banner for that game and leaves Steam's own Ignore button alone.

![The store home's personal calendar and a recommendation row, where game images carry compact chips such as EULA, Early Access and Account in their corner](docs/store/screenshots/08-calendar.png)

![The store home's Top Played on Steam Deck, Your Wishlist and DLC for Your Games rows with compact chips on the game images](docs/store/screenshots/09-deck.png)

![Steam's own hover card for a game in search results, ending with an Early Access chip under the user tags](docs/store/screenshots/10-hover.png)

![The discovery queue player opened from the store home, with chips beside the game in its right column](docs/store/screenshots/06-queue.png)

### Settings

![The settings page on its General tab, with the tag tabs on the left and the Tag order card listing every tag with a drag handle](docs/store/screenshots/04-settings.png)

- The options page has General, Backups and Data tabs and a tab for each tag, in the tag order: alphabetical by Steam's words until you reorder them.
- A tag's tab holds the choices above and what you ignored for that tag.
- The General tab opens with sample settings to download or apply, picks the language (automatic follows the store page) and lists what you ignored for all tags. Backups holds the backup file, and Data holds Lookup results and Reset.
- The Tag order card ranks the tags for chips, the banner, summaries, the tabs and the popup. Drag a tag by its handle, or use Space and the arrow keys. The first tags win where space runs short.

![The settings tab of the Steam Deck tag: the switch for the tag, the rating to tag, the badge and banner switches, custom chip texts and their preview](docs/store/screenshots/05-tag.png)

Your chip text replaces the words on the chip. The tabs, the Tag order card and the popup keep the short names. The hover card and the banner's headings keep Steam's words, and a screen reader reads your text first, then Steam's.

![A wishlist where rows carry chips such as EULA, No Family Sharing, Account and Early Access, and the rows whose tags are set to Dim are faded](docs/store/screenshots/07-wishlist.png)

![The store home with the toolbar popup open over it: a line that counts the games whose tags loaded, then every tag with its Show, Dim and Hide control and its on or off switch](docs/store/screenshots/03-home.png)

In the header of the toolbar popup, a power switch beside the gear turns Tag Kit off and on for every store page at once, with no reload. While it is off, no store page looks anything up or shows a tag, and the toolbar icon stays dimmed. Below the header, the popup counts the games on the page whose tags have loaded, then lists every tag with its list filter and switch. A tag's name opens its tab in the settings. The options page has the same power switch in its header. The userscript opens the same settings in a dialog from the script manager's menu, with the power switch next to the dialog's title.

<details>
<summary>More on the settings</summary>

- In Tag order, clicking a tag's handle and then the handle at another place moves the tag there. Dashed lines mark the cuts: game images and search suggestions show the first two tags, and search, wishlist and DLC rows the first three.
- A tag's tab in the tab list shows its short name in bold and whether it is on, with Steam's heading or a plain description on a quieter line below. Its panel keeps Steam's heading as the title.
- Lookup results counts the games kept on your device and clears them.
- Reset all settings puts every tag, chip text, badge color and the tag order back to their defaults, and keeps the power switch, your language and your ignore lists. Applying the sample settings or restoring a backup leaves the power switch as it is too. Stop ignoring everything empties the ignore lists. Each asks you to confirm first.
- "Go back" returns to the store tab the popup opened the settings from and closes the settings tab. Without such a tab, it closes the settings tab when the window holds other tabs, and otherwise opens the store home.
- The page remembers the last tab, and a link to `options.html#tab=drm` opens the DRM tab.

</details>

### Known gaps

- In the header's search suggestions on a game's own store page, the suggestion for that same game gets no badge. The banner on the page shows its report.

## Install

- <img src="https://cdn.simpleicons.org/chromewebstore" alt="" width="16" height="16"> [Chrome Web Store](https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp).
- <img src="https://cdn.simpleicons.org/firefoxbrowser" alt="" width="16" height="16"> [Firefox Add-ons (AMO)](https://addons.mozilla.org/en-US/firefox/addon/tag-kit-for-steam/).
- <img src="https://cdn.simpleicons.org/greasyfork" alt="" width="16" height="16"> Userscript on [Greasy Fork](https://greasyfork.org/en/scripts/604708-tag-kit-for-steam), for Tampermonkey or Violentmonkey.
- <img src="https://cdn.simpleicons.org/github/8b949e" alt="" width="16" height="16"> Userscript from GitHub: open the `.user.js` file from the [latest release](https://github.com/jrv97/tag-kit-for-steam/releases/latest) in Tampermonkey or Violentmonkey.

In Chrome, Edge and other Chromium browsers, the userscript runs only after you turn on "Allow User Scripts" for the script manager. The [FAQ](#faq) shows how.

## Help and feedback

- <img src="https://api.iconify.design/lucide/message-circle-question-mark.svg?color=%238f73f3" alt="" width="16" height="16"> [Read the FAQ](https://github.com/jrv97/tag-kit-for-steam#faq)
- <img src="https://api.iconify.design/lucide/bug.svg?color=%238f73f3" alt="" width="16" height="16"> [Report a bug](https://github.com/jrv97/tag-kit-for-steam/issues/new?template=bug_report.yml)
- <img src="https://api.iconify.design/lucide/lightbulb.svg?color=%238f73f3" alt="" width="16" height="16"> [Request a feature](https://github.com/jrv97/tag-kit-for-steam/issues/new?template=feature_request.yml)
- <img src="https://api.iconify.design/lucide/code-xml.svg?color=%238f73f3" alt="" width="16" height="16"> [Read the source code](https://github.com/jrv97/tag-kit-for-steam)
- <img src="https://api.iconify.design/lucide/languages.svg?color=%238f73f3" alt="" width="16" height="16"> [Request a language or fix a translation](https://github.com/jrv97/tag-kit-for-steam/issues/new?template=translation.yml)
- <img src="https://api.iconify.design/lucide/star.svg?color=%238f73f3" alt="" width="16" height="16"> Rate it on [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tag-kit-for-steam/reviews/) or the [Chrome Web Store](https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp/reviews)

## FAQ

<details>
<summary><strong>Why does a game have no chip?</strong></summary>

A chip appears only when Steam's data carries one of the tags you switched on and that tag's "Badge on games" switch is on. A game whose developer reported nothing for a tag, or for which Steam sent no data, gets no chip, and no other mark stands in for one. A missing AI chip means Steam's data for the game lacks an AI Generated Content Disclosure, or the lookup got no answer. It says nothing about how the game was made.

The Steam Deck and Steam Machine tags work the same way: a game Valve has not rated gets no chip. Each one tags only the rating chosen under "Value to tag" in its tab, Unsupported at first. A Verified or Playable game gets no chip until you choose that rating.

Family Sharing is the one tag that can show a missing feature. A paid game whose features Steam lists without Family Sharing gets "No Family Sharing", and its card names the features Steam lists as the source. The tag starts with only "Not Available" ticked under "Values to tag". Tick "Available" there to get a "Family Sharing" chip on games that list it.

A game you ignored shows no chip for the tags you ignored it for, and the same goes for games by a developer or publisher you ignored. The settings list what you ignored.

</details>

<details>
<summary><strong>What do Show, Dim and Hide do?</strong></summary>

Each tag has its own list filter: "Games with this tag" in its settings tab, and the Show, Dim and Hide control on its row in the toolbar popup.

- Show leaves lists as they are, apart from the chips. It is the default.
- Dim fades the games with that tag in lists. Hovering over a game or moving keyboard focus to it brings it back.
- Hide removes those games from lists. On search results one line says how many titles it hid, and its button shows them again, dimmed, until you press Hide them or reload. Where hiding would break a list (the wishlist, the discovery queue, the store home's main carousel and the large carousel on hub and sale pages), the games are dimmed instead.

When a game carries several tags, the strongest filter wins: Hide over Dim over Show.

</details>

<details>
<summary><strong>What does "could not be checked" mean, and what does Check again do?</strong></summary>

A lookup fails when a request breaks, Steam limits requests or Steam's answer does not parse. Dim and Hide never act on a game whose lookup failed, since its tags are unknown. On search results, the line Tag Kit adds above the results then says how many titles could not be checked for the tags set to Dim or Hide.

The toolbar popup and the userscript dialog say "Tags loaded for 46 games. 2 could not be checked" and offer a Check again button. It asks Steam again for those games only, up to 50 games per request, without a reload. While Steam limits requests, it waits for the pause to end and then asks.

In the Data tab of the settings, Lookup results shows how many games are kept on your device and clears them, all of them or only those Steam gave no answer for.

</details>

<details>
<summary><strong>The userscript does nothing in Chrome or Edge. What do I turn on?</strong></summary>

Chrome, Edge and other Chromium browsers run userscripts only after you allow it for the script manager. Open `chrome://extensions` (`edge://extensions` in Edge), choose Details on Tampermonkey or Violentmonkey and turn on "Allow User Scripts" (before Chrome 138, Developer mode on the extensions page). Then reload the store page.

The userscript opens its settings from the script manager's menu, under "Settings". Changes apply on the open page without a reload, apart from the language, which applies on the next page load. Other open store tabs pick them up at once, unless the script manager lacks `GM_addValueChangeListener`. Then those tabs apply them on their next page load, and the dialog says so.

</details>

<details>
<summary><strong>What is the text at the top of the toolbar popup?</strong></summary>

The first time you open the popup, a short intro sits under its header and explains the switches and the list filters. After an update, the header says "Updated to" and the new version, with a "What's new" link to the release notes on GitHub. Each shows once. The userscript shows neither.

</details>

<details>
<summary><strong>Why is the toolbar icon dimmed?</strong></summary>

The icon is dimmed on tabs outside the Steam store and in full color on store tabs. The extension runs only on `store.steampowered.com`. It is dimmed on store tabs too while the power switch in the popup is off. The popup and its switches work on any tab.

</details>

<details>
<summary><strong>Why does a developer's Early Access note show bold text and lists?</strong></summary>

Developers write the Early Access note in Steam's formatting (BBCode), and the hover card and the banner show that formatting: bold, italic, underline, strikethrough, headings, lists, quotes, code and horizontal rules. A link shows its words without the link, pictures and videos are left out, and a spoiler shows as "Spoiler" without its hidden words. A bracketed tag outside that set (`[UPDATE]`, for one) stays as the developer typed it. Other developer text, the AI Generated Content Disclosure among it, shows as plain text.

</details>

<details>
<summary><strong>Does the extension send my data anywhere?</strong></summary>

Only app IDs, the page's language and a fixed country code, and only to Valve. The [Privacy](#privacy) section has the details.

</details>

## Privacy

Nothing is collected. The app IDs of the games on the page, the page's language and a fixed country code (`US`, the same for everyone) go without cookies to Valve's own hosts, which you are already using, to look up their tags. Nothing goes to the developer of this extension or to any other host. Your settings and lookup results stay in your browser. [PRIVACY.md](PRIVACY.md) has the details.

## Contributing

Contributions are welcome. Open an issue with one of the [issue forms](https://github.com/jrv97/tag-kit-for-steam/issues/new/choose) before you write a change, so we can agree on it first. [CONTRIBUTING.md](CONTRIBUTING.md) covers the setup, translations, changelog fragments and the branch, commit and pull request conventions.

### On large language models

Use of LLMs in writing software is welcome. They're valuable tools that help us explore ideas, solve problems and write better code.

However, I require contributors to understand what they push. I won't spend time reviewing low-effort work or raw, unoptimized LLM output. Before you open a pull request:

- read every line of the diff and be ready to explain any of it in review;
- run `mise run ci` and make it pass;
- trim the change to what the issue asks for.

## Development

<details>
<summary>Development guide</summary>

Requirements: [mise](https://mise.jdx.dev) and Git. mise installs every other tool at the pinned version (Node, pnpm, Python, uv, dprint, ruff, mypy, shellcheck, shfmt, actionlint, zizmor, changie, gh, web-ext), and pnpm installs the JavaScript libraries (esbuild, TypeScript, oxlint, knip, valibot, vitest) and the test DOM (happy-dom) from the lockfile. On Windows, use Git for Windows; see `mise.local.toml.example` for putting Git Bash ahead of WSL's `bash` when running tasks from PowerShell.

```bash
mise trust
mise run setup
```

`setup` installs the tools and the JavaScript dependencies, writes the pre-commit and pre-push Git hooks, and checks the browser paths. Copy `mise.local.toml.example` to `mise.local.toml` (ignored by Git) and set `TKS_GECKO_BIN` and `TKS_GECKO_PROFILE` (Firefox Nightly and a profile dedicated to this project), plus `TKS_CHROMIUM_BIN` and `TKS_CHROMIUM_PROFILE` (Chromium and its own profile).

Main tasks:

- `mise run fmt`: format every file we own (width 100; Markdown is formatted for structure only).
- `mise run lint`, `mise run typecheck`, `mise run test`: oxlint with type-aware rules, knip for dead exports and files, ruff, mypy, shellcheck, actionlint and zizmor; TypeScript 7; vitest with happy-dom.
- `mise run build`: build `dist/chromium`, `dist/gecko`, `dist/userscript` and the dev-only `dist/dev`.
- `mise run check`: text, catalog, version and bundle checks on top of the build.
- `mise run ci`: everything CI runs. The pre-push hook runs `prepush`, which is the same without the reproducibility check and `web-ext lint`.
- `mise run dev`: rebuild on change. In another terminal, `mise run run-gecko` (Firefox Nightly only) or `mise run run-chromium` loads the build with auto-reload.
- `mise run e2e`: build, then drive the extension in Chromium and Firefox Nightly (`TKS_CHROMIUM_BIN`, `TKS_GECKO_BIN`) with puppeteer-core, on a fresh profile per run. It opens real windows and is not part of `ci` (ADR 0020).
- `mise run package`: write the Chromium and Gecko zips, the userscript and its `.meta.js`, and the source archive for store reviewers to `artifacts/`, then check them.
- `mise run canary`: check that live Steam still answers in the shape the detectors expect and that each app page's AI heading matches the GetItems verdict (five requests). It is not part of `ci`; the `live-pages` workflow runs it daily, and it runs before a release. A problem fails that workflow's run, which lists it in the job summary on the Actions tab.
- `mise run capture-fixtures`: refresh the public test fixtures from the live store.
- `mise run icons`: render the extension icon PNGs in `assets/icons/` from `mark-purple.svg` with headless Chromium (`TKS_CHROMIUM_BIN`).
- `mise run change-new`: add a changelog fragment. A pull request that changes `src/` or a runtime dependency needs one, unless it carries the `no-changelog-fragment` label.

### Try a build in your browser

For the quick loop, `mise run run-chromium` or `mise run run-gecko` builds, opens the browser with the dedicated profile from `mise.local.toml` and reloads the extension after each rebuild. Run `mise run dev` in another terminal to rebuild on every change.

To test what a release ships, run `mise run package`. It writes these files to `artifacts/`:

- `tag-kit-for-steam-chromium-<version>.zip` and `tag-kit-for-steam-gecko-<version>.zip`.
- `tag-kit-for-steam.user.js` and `tag-kit-for-steam.meta.js`.
- `tag-kit-for-steam-source-<version>.zip`, the archive for store reviewers.

`<version>` is the `package.json` version, which holds the last release. A local package carries that number. Load it like this:

- Chromium: open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick `dist/chromium`. Chromium cannot load the zip.
- Firefox Nightly: open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick the Gecko zip. The browser removes it on restart.
- Userscript: open `artifacts/tag-kit-for-steam.user.js` in Tampermonkey or Violentmonkey.

Run `mise run ci` before trusting a package. It adds the reproducibility check and `web-ext lint`.

</details>

## Build from source

<details>
<summary>Build steps</summary>

For store reviewers and anyone who wants to reproduce a release. The build runs on Linux, macOS and Windows; releases are built on Ubuntu 24.04. The source archive in each release (`tag-kit-for-steam-source-<version>.zip`) holds everything the steps below need, including the lockfiles. It leaves out `docs/` apart from `docs/design/tokens.css`, which the build reads.

1. Install mise: `curl https://mise.run | sh` (see [mise's install guide](https://mise.jdx.dev/getting-started.html) for other options).
2. In the source folder, run `mise trust`, then `mise install`. This installs the exact tool versions pinned in `mise.toml` and `mise.lock`.
3. Run `mise run build`. It installs the JavaScript dependencies from `pnpm-lock.yaml` and writes the unminified bundles to `dist/` (`dist/gecko` is the Firefox add-on).

`mise run check-reproducible` builds twice and fails if any output byte differs.

</details>

## Releasing

<details>
<summary>Release process</summary>

[ADR 0005](docs/adr/0005-release-pipeline.mdx) records the design. Versions are unpadded CalVer: `2026.10.21`, and `2026.10.21.1` for a recut on the same day. The `package.json` version holds the last release, and feature pull requests never edit it.

1. A pull request that changes `src/` adds a changelog fragment with `mise run change-new`.
2. The `release-train` workflow runs at 00:00 UTC or on demand. `gh workflow run release-train.yml -f dry_run=true` reports the version it would cut and opens nothing. A real run opens a batch pull request that bumps the version and writes the changelog, and the pull request merges when the checks pass. With no fragments there is no release.
3. After CI passes on the merged batch commit, the pipeline tags it. `release-nightly` builds once, checks that the build reproduces, and publishes a GitHub prerelease with the five artifacts from `mise run package`. No store is touched. Install the prerelease by hand to test it.
4. To ship, run `gh workflow run release-prod.yml --ref <tag> -f tag=<tag>`. It promotes the prerelease artifacts without a rebuild. The Chrome Web Store and AMO jobs each wait for a reviewer's approval. The last job marks the release as latest, which updates userscript installs.

A recut after a store rejection needs a new `.N` version, because AMO never reuses a version number.

</details>

## Prior art and thanks

No code is copied from any of these projects. Ideas that shaped this one are credited here, and two projects are listed for comparison only.

- [AI warning for Steam](https://github.com/seeeeew/aiwarningforsteam) by seeeeew: the low-permission manifest, separate cache lifetimes for positive and negative results, and the idea of an automated check for heading changes, and a control for the list filter on the search page itself.
- [Steam AI Games Indicator](https://github.com/Pierre-Demessence/SteamAIGamesIndicator) by Pierre-Demessence: badging every surface, including wishlist and home capsules, guarding against age gates before trusting a negative, serial requests with a delay, and a hide option inside the search page's own filters.
- [AI Generated Content Filter for Steam](https://github.com/SoBloxsy/AI-Content-Hider-for-Steam) by SoBloxsy: falling back from hiding to highlighting where hiding breaks a list.
- [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam): ideas only (handling both classic and React store pages, one module per feature, the request for a dismissible banner, and a note on package pages about what the included games carry). It is GPL-3.0 licensed, and nothing from it is used in any form.
- [uBlock Origin](https://github.com/gorhill/uBlock) by Raymond Hill: the dimmed toolbar icon on pages where the extension does nothing, and the idea of one power switch for the whole extension. It is GPL-3.0 licensed, and nothing from it is used in any form.
- [Slop-Inator](https://github.com/Dysnomia-Studio/slopinator) by Dysnomia Studio: listed for comparison. It shaped no part of this project.
- [Enhanced Steam](https://github.com/jshackles/Enhanced_Steam) by Jason Shackles: listed for comparison. Its development ended in 2019, and Augmented Steam continues from it. It is GPL-3.0 licensed, and nothing from it is used in any form.

## How it was built

I built this extension with [Claude Code](https://claude.com/claude-code) and Claude Design. I orchestrated the work and oversaw every decision, with close attention to performance and efficiency, design and testing. The code itself was written with Claude's help, because I wouldn't have time to work on this otherwise, and I've desperately needed this forever. Claude Design kept the design language consistent across the badges, the banner, the hover panel and the settings, small as the app is.

## Not affiliated with Valve

Tag Kit for Steam is an independent project. It is not affiliated with, endorsed by or sponsored by Valve Corporation. Steam and the Steam logo are trademarks of Valve Corporation.

## License

MIT. See [LICENSE](LICENSE). The licenses of the bundled library and of the icon artwork, which derives from Lucide and Simple Icons, are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
