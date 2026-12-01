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

- Tags these kinds of items: AI Generated Content Disclosure, Kernel Level Anti-Cheat and other Anti-Cheat Software, 3rd-party DRM, 3rd-Party Account, 3rd-party EULA, PvP and In-App Purchases.
- Tags Steam Deck and Steam Machine compatibility as Valve rates it (Verified, Playable, Unsupported). These tags start switched off. Each lets you pick the one rating to tag, Unsupported at first, and its chips and list filter act on that rating only. A game Valve has not rated gets no tag.
- Tags Family Sharing from the features Valve computes for each game: Steam's "Family Sharing" when the list holds it, and Steam's "Family Sharing not Available" for a paid game whose list leaves it out. Free games, DLC, demos and games whose features Steam does not send never get the second value. The tag starts switched off, with only the second value ticked. Its chip reads "No Family Sharing", and the card reads "Family Sharing is not supported for this game" and names its source as the features Steam lists for the game.
- Tags Early Access from the flag Steam sends for a game in Early Access. The card shows the developer's own note on the Early Access plan and the release date, and on a game's own page it adds the date of the developer's latest update post, read from the open page. The tag starts switched on, with the badge shown and without a banner entry.
- Adds a badge to capsules and rows (search, wishlist, home, tag and category hubs, sale pages such as Next Fest, developer and publisher pages, the discovery queue, search suggestions) for items that carry one of those tags. Each tag has a short chip (AI, KLAC, Anti-Cheat, DRM, Account, EULA, PvP, IAP, Early Access, a rating such as "Deck Unsupported", "Family Sharing" and "No Family Sharing"), and a +N chip stands for the tags that do not fit. You can rename a tag's chips in your own words in the settings.
- Opens a card on hover or keyboard focus that lists every tag in Steam's words and ends with a line naming the source: the developer, Valve for the device ratings ("According to Valve"), or for Family Sharing the features Steam lists for the game ("According to the features Steam lists for this game").
- Gives a demo the tags of its full game, each marked "Declared for the full game" in the card and the banner ("For the full game" for what Valve states); a tag the demo declares itself shows as its own. DLC keep their own tags only.
- Shows a row of chips under Steam's tags on the app page, and a non-blocking banner that lists each tag the developer declared and quotes the developer's AI report verbatim.
- Sums up the included games' tags at the top of a package page, one line per tag such as "AI Generated Content Disclosure: 2 of 5 games", from the lookups its rows already use.
- Gives each tag its own switch, badge, banner entry and list filter (Show, Dim or Hide). Filters start on Show, and the strongest filter wins when a game carries several tags. The PvP, In-App Purchases, Steam Deck, Steam Machine and Family Sharing tags start switched off, and the device, Family Sharing and Early Access tags start without a banner entry.
- Lets you ignore a game you consider a false flag, for one tag or for all tags. Its DLC follow it. You can also ignore a developer or a publisher, apart by role, from the banner, and undo it in the settings.
- Backs up your settings and ignore lists to a JSON file on your device and restores them after a check, in the options page and the userscript dialog. One file works in both.

Each tag follows Steam's own words:

- AI Generated Content Disclosure: the developer reported generative AI use. The chip reads "AI", and the card and the banner carry Steam's heading "AI Generated Content Disclosure".
- Kernel Level Anti-Cheat: the game's anti-cheat runs at the kernel level. The chip reads "KLAC".
- Anti-Cheat Software: the game uses anti-cheat software.
- 3rd-party DRM: the game uses DRM from a third party.
- 3rd-Party Account: the game needs an account with a third party.
- 3rd-party EULA: the game needs agreement to a third party's EULA.
- PvP: the game has player-versus-player play.
- In-App Purchases: Steam lists in-app purchases among the game's features. The chip reads "IAP", and the card and the banner carry Steam's name "In-App Purchases".
- Steam Deck Compatibility and Steam Machine Compatibility: Valve rated the game Verified, Playable or Unsupported on that device. The chip reads "Deck Unsupported" or "Steam Machine Playable", and the card carries Steam's heading and Steam's word for the rating.
- Family Sharing: Steam lists Family Sharing among the game's features, which Valve computes. The chip reads "Family Sharing", or "No Family Sharing" for a paid game whose list leaves it out. For that game the card reads "Family Sharing is not supported for this game" and "According to the features Steam lists for this game", and the banner and the settings keep Steam's words, "Family Sharing not Available".
- Early Access: the developer set the game's release state to Early Access, and Steam flags the game. The chip reads "Early Access", and the card carries Steam's line "Early Access Game", the developer's note, the release date and, on the game's own page, the latest update post.

The AI badge marks what the developer chose to report and claims nothing more. A game without the badge carries no claim either way: developers report their AI use themselves.

### On the store

![Steam search results where rows carry chips such as No Family Sharing, Account, EULA and +1 after the game's name, dimmed rows are faded, and a panel under one row names its tags in Steam's words](docs/store/screenshots/01-search.png)

In search results, a row carries a chip for each of its tags after the game's name, three at most, and a +N chip for the rest. Rows whose tags are set to Dim fade. Hovering or tabbing to a chip opens a panel in the style of Steam's game hover, with the developer's own text, any AI service they named and a line in Steam's words for each other tag the game carries.

![A game's store page with a tag row under Steam's tags and a purple banner that quotes the developer's AI Generated Content Disclosure, lists the game's other tags and ends with an Ignore tags for this game button](docs/store/screenshots/02-app.png)

On a game's page, a row of chips sits under Steam's own tags, and a banner above the purchase box quotes the developer's report in their own words and lists the game's other tags. The page's DLC rows get badges too. "Ignore this game" stops the badges and the banner for that game in this extension and does not touch Steam's own Ignore button.

![The store home's personal calendar and a recommendation row, where game images carry compact chips such as EULA, EA, PvP and Account in their corner](docs/store/screenshots/08-calendar.png)

![The store home's Top Played on Steam Deck, Your Wishlist and DLC for Your Games rows with compact chips on the game images](docs/store/screenshots/09-deck.png)

The home page, sale pages such as Next Fest, and tag and category hubs get compact chips on the game's image, two at most, in the style of Steam's own deal labels.

![Steam's own hover card for a game in search results, ending with chips for EULA and PvP under the user tags](docs/store/screenshots/10-hover.png)

Steam's own hover card for a game, which opens over search results, tag hubs and sale pages, ends with a chip for every tag the game carries.

![The discovery queue player opened from the store home, with chips beside the game in its right column](docs/store/screenshots/06-queue.png)

In the discovery queue, the chips sit beside the game in the column with Steam's own details.

### Settings

![The settings page on its General tab, with the tag tabs on the left and the Tag order card listing every tag with a drag handle](docs/store/screenshots/04-settings.png)

The options page opens on a General tab at the top of its rail, with a tab for each tag under a "Tags" caption, in the tag order (alphabetical until you reorder them). A tag's tab shows the tag's short name in bold and whether it is on, with Steam's heading or a plain description on a quieter line below. Its panel keeps Steam's heading as the title and holds switches for the tag, its badge and its banner entry, a Show, Dim and Hide control for lists, and what you ignored for that tag alone. The General tab picks the language (automatic follows the store page), lists what you ignored for all tags, each item with "Stop ignoring", and holds the backup. Lookup results counts the games whose results are kept on your device, and clears them all or only those Steam gave no answer for. Reset puts every setting back to its default or stops ignoring everything, each after a check. "Go back" at the end of the header returns to the store tab the popup opened the settings from and closes the settings tab. Without such a tab it closes the settings tab when the window holds other tabs, and else opens the store home. The page remembers the last tab, and a link to `options.html#tab=drm` opens the DRM tab.

The Tag order card ranks the tags for badges, the banner, summaries, the tabs and the popup: drag a tag by its handle, click its handle and then another, or use Space and the arrow keys. The first tags win where space runs short, and dashed lines mark the cuts. Game images and search suggestions show the first two tags, and search, wishlist and DLC rows the first three; the rest go into +N.

![The settings tab of the Steam Deck tag: the switch for the tag, the rating to tag, the badge and banner switches, custom chip texts and their preview](docs/store/screenshots/05-tag.png)

In a tag's tab you can also name its chips in your own words, with a shorter text for small game images and a preview as you type, and pick its badge color (experimental) with the color square or a hex code. Your text names the chips only. The tabs, the Tag order card and the popup keep the short names, and the hover panel, the banner's headings and screen readers keep Steam's words: a screen reader reads your text first, then Steam's.

![A wishlist where rows carry chips such as EULA, No Family Sharing, Account and Early Access, and the rows whose tags are set to Dim are faded](docs/store/screenshots/07-wishlist.png)

With the list filter on Dim, badged games fade in lists and come back on hover. Hide removes them from lists; on search results one line says how many it hid, and its button shows them again, dimmed, until you reload. Show, the default, leaves lists as they are.

![The store home with the toolbar popup open over it: a line that counts the games whose tags loaded, then every tag with its Show, Dim and Hide control and its on or off switch](docs/store/screenshots/03-home.png)

The toolbar popup opens with a line that counts the games on the store page whose tags have loaded, over a bar that fills as Steam answers. Below it, it lists every tag by its short name, with its Show, Dim and Hide control and its on or off switch. A tag's name opens its tab on the options page, and the gear at the top opens all settings. The userscript opens the same tabs in a dialog from the script manager's menu.

### Known gaps

- In the header's search suggestions on a game's own store page, the suggestion for that same game gets no badge. The banner on the page shows its report.

## Install

- <img src="https://cdn.simpleicons.org/chromewebstore" alt="" width="16" height="16"> [Chrome Web Store](https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp).
- <img src="https://cdn.simpleicons.org/firefoxbrowser" alt="" width="16" height="16"> [Firefox Add-ons (AMO)](https://addons.mozilla.org/en-US/firefox/addon/tag-kit-for-steam/).
- <img src="https://cdn.simpleicons.org/greasyfork" alt="" width="16" height="16"> Userscript on [Greasy Fork](https://greasyfork.org/en/scripts/604708-tag-kit-for-steam), for Tampermonkey or Violentmonkey.
- <img src="https://cdn.simpleicons.org/github/8b949e" alt="" width="16" height="16"> Userscript from GitHub: open the `.user.js` file from the [latest release](https://github.com/jrv97/tag-kit-for-steam/releases/latest) in Tampermonkey or Violentmonkey.

## Help and feedback

- <img src="https://api.iconify.design/lucide/message-circle-question-mark.svg?color=%238f73f3" alt="" width="16" height="16"> [Read the FAQ](https://github.com/jrv97/tag-kit-for-steam#faq)
- <img src="https://api.iconify.design/lucide/bug.svg?color=%238f73f3" alt="" width="16" height="16"> [Report a bug](https://github.com/jrv97/tag-kit-for-steam/issues/new?template=bug_report.yml)
- <img src="https://api.iconify.design/lucide/lightbulb.svg?color=%238f73f3" alt="" width="16" height="16"> [Request a feature](https://github.com/jrv97/tag-kit-for-steam/issues/new?template=feature_request.yml)
- <img src="https://api.iconify.design/lucide/languages.svg?color=%238f73f3" alt="" width="16" height="16"> [Request a language or fix a translation](https://github.com/jrv97/tag-kit-for-steam/issues/new?template=translation.yml)
- <img src="https://api.iconify.design/lucide/star.svg?color=%238f73f3" alt="" width="16" height="16"> Rate it on [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/tag-kit-for-steam/reviews/) or the [Chrome Web Store](https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp/reviews)

## FAQ

### Why does a game have no chip?

A chip appears only when Steam's data carries one of the tags you switched on and that tag's badge switch is on. A game whose developer reported nothing for a tag, or for which Steam sent no data, gets no chip, and no other mark stands in for one. A missing AI chip means Steam's data for the game lacks an AI Generated Content Disclosure, or the lookup got no answer. It says nothing about how the game was made.

The Steam Deck and Steam Machine tags work the same way: a game Valve has not rated gets no chip. Family Sharing is the one tag that can show a missing feature. A paid game whose features Steam lists without Family Sharing gets "No Family Sharing", and its card names the features Steam lists as the source.

A game you ignored shows no chip for the tags you ignored it for, and the same goes for games by a developer or publisher you ignored. The settings list what you ignored.

### What do Show, Dim and Hide do?

Each tag has its own list filter: "Games with this tag" in its settings tab, and the Show, Dim and Hide control on its row in the toolbar popup.

- Show leaves lists as they are, apart from the chips. It is the default.
- Dim fades the games with that tag in lists. Hovering over a game or moving keyboard focus to it brings it back.
- Hide removes those games from lists. On search results one line says how many titles it hid, and its button shows them again, dimmed, until you press Hide them or reload. Where hiding would break a list (the wishlist, the discovery queue, the store home's main carousel and the large carousel on hub and sale pages), the games are dimmed instead.

When a game carries several tags, the strongest filter wins: Hide over Dim over Show.

### What does "could not be checked" mean, and what does Check again do?

A lookup fails when a request breaks, Steam limits requests or Steam's answer does not parse. Dim and Hide never act on a game whose lookup failed, since its tags are unknown. On search results, the line Tag Kit adds above the results then says how many titles could not be checked for the tags set to Dim or Hide.

The toolbar popup and the userscript dialog say "Tags loaded for 46 games. 2 could not be checked" and offer a Check again button. It asks Steam again for those games only, up to 50 games per request, without a reload. While Steam limits requests, it waits for the pause to end and then asks.

In the General tab of the settings, Lookup results shows how many games are kept on your device and clears them, all of them or only those Steam gave no answer for.

### The userscript does nothing in Chrome or Edge. What do I turn on?

Chrome, Edge and other Chromium browsers run userscripts only after you allow it for the script manager. Open `chrome://extensions` (`edge://extensions` in Edge), choose Details on Tampermonkey or Violentmonkey and turn on "Allow User Scripts". Before Chrome 138, the switch was Developer mode on the extensions page. Then reload the store page.

The userscript opens its settings from the script manager's menu, under "Settings". Changes apply right away. A script manager without `GM_addValueChangeListener` applies them on the next page load, and the dialog says so.

### What is the text at the top of the toolbar popup?

The first time you open the popup, a short intro sits under its header and explains the switches and the list filters. After an update, the header says "Updated to" and the new version, with a "What's new" link to the release notes on GitHub. Each shows once. The userscript shows neither.

### Why is the toolbar icon dimmed?

The icon is dimmed on tabs outside the Steam store and in full color on store tabs. The extension runs only on `store.steampowered.com`. The popup and its switches work on any tab.

### Why does a developer's Early Access note show bold text and lists?

Developers write the Early Access note in Steam's formatting (BBCode), and the hover card and the banner show that formatting: bold, italic, underline, strikethrough, headings, lists, quotes, code and horizontal rules. A link shows its words without the link, pictures and videos are left out, and a spoiler shows as "Spoiler" without its hidden words. A bracketed tag outside that set (`[UPDATE]`, for one) stays as the developer typed it. Other developer text, the AI Generated Content Disclosure among it, shows as plain text.

### Does the extension send my data anywhere?

Only app IDs and the page's language, and only to Valve. The app IDs of the games on the page go to Valve's own hosts without cookies to look up their tags. Nothing goes to the developer of this extension or to any other host. Your settings and lookup results stay in your browser. [PRIVACY.md](PRIVACY.md) has the details.

## Privacy

Nothing is collected. App IDs of the items on the page go, without cookies, only to Valve's own hosts you are already using. See [PRIVACY.md](PRIVACY.md).

## Contributing

Contributions are welcome. Open an issue with one of the [issue forms](https://github.com/jrv97/tag-kit-for-steam/issues/new/choose) before you write a change, so we can agree on it first. [CONTRIBUTING.md](CONTRIBUTING.md) covers the setup, translations, changelog fragments and the branch, commit and pull request conventions.

### On large language models

Use of LLMs in writing software is welcome. They're valuable tools that help us explore ideas, solve problems and write better code.

However, I require contributors to understand what they push. I won't spend time reviewing low-effort work or raw, unoptimized LLM output. Before you open a pull request:

- read every line of the diff and be ready to explain any of it in review;
- run `mise run ci` and make it pass;
- trim the change to what the issue asks for.

## Development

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

`<version>` is the `package.json` version, which holds the last release, so a local package carries that number. Load it like this:

- Chromium: open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick `dist/chromium`. Chromium cannot load the zip.
- Firefox Nightly: open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick the Gecko zip. The browser removes it on restart.
- Userscript: open `artifacts/tag-kit-for-steam.user.js` in Tampermonkey or Violentmonkey.

Run `mise run ci` before trusting a package. It adds the reproducibility check and `web-ext lint`.

## Build from source

For store reviewers and anyone who wants to reproduce a release. The build runs on Linux, macOS and Windows; releases are built on Ubuntu 24.04. The source archive in each release (`tag-kit-for-steam-source-<version>.zip`) holds everything below needs, including the lockfiles. It leaves out `docs/` apart from `docs/design/tokens.css`, which the build reads.

1. Install mise: `curl https://mise.run | sh` (see [mise's install guide](https://mise.jdx.dev/getting-started.html) for other options).
2. In the source folder, run `mise trust`, then `mise install`. This installs the exact tool versions pinned in `mise.toml` and `mise.lock`.
3. Run `mise run build`. It installs the JavaScript dependencies from `pnpm-lock.yaml` and writes the unminified bundles to `dist/` (`dist/gecko` is the Firefox add-on).

`mise run check-reproducible` builds twice and fails if any output byte differs.

## Releasing

[ADR 0005](docs/adr/0005-release-pipeline.mdx) records the design. Versions are unpadded CalVer: `2026.10.21`, and `2026.10.21.1` for a recut on the same day. The `package.json` version holds the last release, and feature pull requests never edit it.

1. A pull request that changes `src/` adds a changelog fragment with `mise run change-new`.
2. The `release-train` workflow runs at 00:00 UTC or on demand. `gh workflow run release-train.yml -f dry_run=true` reports the version it would cut and opens nothing. A real run opens a batch pull request that bumps the version and writes the changelog, and the pull request merges when the checks pass. With no fragments there is no release.
3. After CI passes on the merged batch commit, the pipeline tags it. `release-nightly` builds once, checks that the build reproduces, and publishes a GitHub prerelease with the five artifacts from `mise run package`. No store is touched. Install the prerelease by hand to test it.
4. To ship, run `gh workflow run release-prod.yml --ref <tag> -f tag=<tag>`. It promotes the prerelease artifacts without a rebuild. The Chrome Web Store and AMO jobs each wait for a reviewer's approval. The last job marks the release as latest, which updates userscript installs.

A recut after a store rejection needs a new `.N` version, because AMO never reuses a version number.

## Prior art and thanks

No code is copied from any of these projects. Ideas that shaped this one are credited here, and two projects are listed for comparison only.

- [AI warning for Steam](https://github.com/seeeeew/aiwarningforsteam) by seeeeew: the low-permission manifest, separate cache lifetimes for positive and negative results, and the idea of an automated check for heading changes, and a control for the list filter on the search page itself.
- [Steam AI Games Indicator](https://github.com/Pierre-Demessence/SteamAIGamesIndicator) by Pierre-Demessence: badging every surface, including wishlist and home capsules, guarding against age gates before trusting a negative, serial requests with a delay, and a hide option inside the search page's own filters.
- [AI Generated Content Filter for Steam](https://github.com/SoBloxsy/AI-Content-Hider-for-Steam) by SoBloxsy: falling back from hiding to highlighting where hiding breaks a list.
- [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam): ideas only (handling both classic and React store pages, one module per feature, the request for a dismissible banner, and a note on package pages about what the included games carry). It is GPL-3.0 licensed, and nothing from it is used in any form.
- [Slop-Inator](https://github.com/Dysnomia-Studio/slopinator) by Dysnomia Studio: listed for comparison. It shaped no part of this project.
- [Enhanced Steam](https://github.com/jshackles/Enhanced_Steam) by Jason Shackles: listed for comparison. Its development ended in 2019, and Augmented Steam continues from it. It is GPL-3.0 licensed, and nothing from it is used in any form.

## How it was built

I built this extension with [Claude Code](https://claude.com/claude-code) and Claude Design. I orchestrated the work and oversaw every decision, with close attention to performance and efficiency, design and testing. The code itself was written with Claude's help, because I wouldn't have time to work on this otherwise, and I've desperately needed this forever. Claude Design kept the design language consistent across the badges, the banner, the hover panel and the settings, small as the app is.

## Not affiliated with Valve

Tag Kit for Steam is an independent project. It is not affiliated with, endorsed by or sponsored by Valve Corporation. Steam and the Steam logo are trademarks of Valve Corporation.

## License

MIT. See [LICENSE](LICENSE). The licenses of the bundled library and of the icon artwork, which derives from Lucide and Simple Icons, are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
