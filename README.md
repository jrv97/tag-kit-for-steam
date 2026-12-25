<p align="center">
  <img
    src="assets/icons/mark-purple.svg"
    alt="Tag Kit for Steam logo: a purple Steam badge with a tag at its lower right"
    width="96"
    height="96"
  >
</p>

<h1 align="center">Tag Kit for Steam</h1>

<p align="center"><strong>Tags Steam games with what Steam reports.</strong></p>

<p align="center">
  <a href="https://github.com/jrv97/tag-kit-for-steam/releases/latest"><img src="https://img.shields.io/github/v/release/jrv97/tag-kit-for-steam?label=version&color=5f42c8" alt="Latest release"></a>
  <a href="https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp"><img src="https://img.shields.io/badge/Chrome-extension-5f42c8?logo=googlechrome&logoColor=white" alt="Chrome extension"></a>
  <a href="https://addons.mozilla.org/en-US/firefox/addon/tag-kit-for-steam/"><img src="https://img.shields.io/badge/Firefox-add--on-5f42c8?logo=firefoxbrowser&logoColor=white" alt="Firefox add-on"></a>
  <a href="https://greasyfork.org/en/scripts/604708-tag-kit-for-steam"><img src="https://img.shields.io/badge/userscript-Greasy%20Fork-5f42c8?logo=greasyfork&logoColor=white" alt="Userscript on Greasy Fork"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-5f42c8" alt="MIT license"></a>
  <br>
  <a href="#what-it-does"><img src="https://img.shields.io/badge/tags-12%2C%20customizable-5f42c8" alt="12 customizable tags"></a>
  <a href="#privacy"><img src="https://img.shields.io/badge/telemetry-none-5f42c8" alt="No telemetry"></a>
  <a href="#privacy"><img src="https://img.shields.io/badge/requests-Valve%20only-5f42c8" alt="Requests go to Valve only"></a>
  <a href="#settings-page-and-popup"><img src="https://img.shields.io/badge/languages-English%20%7C%20Spanish-5f42c8" alt="In English and Spanish"></a>
</p>

<p align="center">
  <img
    src="docs/store/assets/hero.webp"
    alt="Steam search results with chips such as EULA, No Family Sharing, Early Access and Deck Verified after each game's name. Monster Hunter Rise is dimmed, and the Tag Kit popup beside the list has 3rd-party DRM set to Dim"
  >
</p>

<table align="center">
  <tr>
    <td align="center" valign="top" width="25%">
      <h3><img src="docs/store/assets/numbers/games.svg" alt="50 games" height="36"></h3>
      checked in one request<br><sub>instead of 50 store pages</sub>
    </td>
    <td align="center" valign="top" width="25%">
      <h3><img src="docs/store/assets/numbers/data.svg" alt="20x less" height="36"></h3>
      data than store pages<br><sub>97 KB, compared with 1.95 MB</sub>
    </td>
    <td align="center" valign="top" width="25%">
      <h3><img src="docs/store/assets/numbers/permission.svg" alt="1" height="36"></h3>
      browser permission<br><sub>storage, plus access to Steam store pages</sub>
    </td>
    <td align="center" valign="top" width="25%">
      <h3><img src="docs/store/assets/numbers/collected.svg" alt="0" height="36"></h3>
      data collected<br><sub>no telemetry, accounts or ads</sub>
    </td>
  </tr>
</table>

<p align="center">
  <sub>Measured signed out on December 25, 2026, with the 50 top-selling games: the response to one request, and the HTML of their 50 store pages, both compressed.</sub>
</p>

Tag Kit for Steam is a browser extension for Chrome, Edge and Firefox that tags games on the Steam store with what Steam's own data says about them.

It also runs in other Chromium-based browsers and as a userscript in Tampermonkey and Violentmonkey. It tags AI Generated Content Disclosure, Anti-Cheat (Kernel Level flagged separately), 3rd-party DRM, 3rd-Party Account, 3rd-party EULA, PvP, In-App Purchases, Valve's Steam Deck and Steam Machine compatibility ratings, Family Sharing as Steam's features list it, and Early Access.

Tag Kit reads Steam's store data and sends only app IDs, the page's language and a fixed country code, all to Valve.

> Status: published on the Chrome Web Store, Firefox Add-ons and Greasy Fork (links under [Install](#install)). It isn't on Edge Add-ons yet; the [FAQ](#faq) says why, and how to install it in Edge. [Releases](https://github.com/jrv97/tag-kit-for-steam/releases) are on GitHub.

## Install

- <img src="https://cdn.simpleicons.org/chromewebstore" alt="" width="16" height="16"> [Chrome Web Store](https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp).
- <img src="https://cdn.simpleicons.org/firefoxbrowser" alt="" width="16" height="16"> [Firefox Add-ons (AMO)](https://addons.mozilla.org/en-US/firefox/addon/tag-kit-for-steam/).
- <img src="https://cdn.simpleicons.org/greasyfork" alt="" width="16" height="16"> Userscript on [Greasy Fork](https://greasyfork.org/en/scripts/604708-tag-kit-for-steam), for Tampermonkey or Violentmonkey.
- <img src="https://cdn.simpleicons.org/github/8b949e" alt="" width="16" height="16"> Userscript from GitHub: open the `.user.js` file from the [latest release](https://github.com/jrv97/tag-kit-for-steam/releases/latest) in Tampermonkey or Violentmonkey.

In Chrome, Edge and other Chromium browsers, the userscript needs "Allow User Scripts" turned on for the script manager. The [FAQ](#faq) has the steps.

## What sets it apart

- Each tag has its own switch, color, chip text and list filter, and you can drag the tags into the order you want.
- Tag Kit asks Steam about up to 50 games in one request instead of opening a store page for each. Only a game that request has no data for falls back to its store page, at most 10 per page you view. The answers stay on your device for up to a week, and a reload rarely asks Steam again.
- It goes easy on Steam. A page sends one request at a time to each of the two Valve hosts it asks, and leaves a second between them. If a host refuses one, every tab leaves it alone for 60 to 70 seconds, with the exact time picked at random so browsers don't all come back at once.
- Requests go only to Valve, without your cookies.
- When a lookup fails, the popup counts that game as one that could not be checked, and never as one without tags.
- The hover card names each tag in Steam's words and quotes the developer's text.
- The code ships unminified, for anyone who wants to read what they install.

## What it does

Tag Kit adds chips to Steam store items for twelve tags. Seven are on from the start, and you can switch each one on or off. Hovering or tabbing to a chip opens a card that names each tag in Steam's words and names its source. Each tag also has a list filter that can dim or hide the games that carry it.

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

The [FAQ](#faq) explains why a game has no chip.

<details>
<summary>Tag details</summary>

- AI Generated Content Disclosure: the card and the banner quote the developer's report verbatim and name any AI service they listed.
- Steam Deck and Steam Machine: Valve rates a game Verified, Playable or Unsupported on each device.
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

<img src="docs/store/assets/app.webp" alt="ARC Raiders on the Steam store, with a tag row under Steam's tags and a purple banner that quotes the developer's AI Generated Content Disclosure, lists the game's other tags and ends with an Ignore tags for this game button">

"Ignore this game" in the banner stops the chips and the banner for that game and leaves Steam's own Ignore button alone.

<table>
  <tr>
    <td valign="top" width="50%">
      <img
        src="docs/store/assets/card.webp"
        alt="A search row for Red Dead Redemption 2 with its chips and the open hover card, which lists Family Sharing, In-App Purchases, Requires 3rd-Party Account and Requires agreement to a 3rd-party EULA"
      >
      <br>Hover a chip to read each tag in Steam's words, with its source.
    </td>
    <td valign="top" width="50%">
      <img
        src="docs/store/assets/images.webp"
        alt="Rockstar Games' page on Steam, with chips such as KLAC, No Family Sharing and +3 in the corner of each game image"
      >
      <br>Game images carry up to two chips and a count of the rest.
    </td>
  </tr>
  <tr>
    <td valign="top" width="50%">
      <img
        src="docs/store/assets/hide.webp"
        alt="Search results under a line that says 1 title has been hidden by Tag Kit, with Witchfire dimmed for its Early Access tag"
      >
      <br>Dim or hide the games that carry a tag. On search results, a line counts the hidden ones, and its button shows them again.
    </td>
    <td valign="top" width="50%">
      <img
        src="docs/store/assets/steam-card.webp"
        alt="Steam's hover card for Baldur's Gate 3, with EULA and Deck Verified chips under its user tags"
      >
      <br>Steam's own hover card ends with every tag the game carries.
    </td>
  </tr>
</table>

### Settings for each tag

- Whether the tag is on, and whether it shows a chip and a banner entry.
- Its list filter: Show, Dim or Hide. The [FAQ](#faq) explains each.
- Its chip text in your own words, with a shorter one for game images narrower than 400 pixels.
- Its color (experimental) for the chip, the banner entry and the hover card.
- For Steam Deck and Steam Machine, the one rating to tag. The chips, the banner entry and the list filter act on that rating only.
- For Family Sharing, which values to tag: "Not Available", "Available" or both.

### Demos, ignoring and backup

- A demo shows the tags of its full game, marked "Declared for the full game", or "For the full game" for what Valve states. A tag the demo declares itself shows as its own. DLC keep their own tags.
- You can ignore a game you consider a false flag, for one tag or for all tags, and its DLC follow it. You can also ignore a developer or a publisher from the banner, each role on its own, and undo it in the settings.
- A JSON backup file on your device holds your settings and ignore lists and restores them after you confirm, from the options page or the userscript dialog. One file works in both.

### Settings page and popup

<table>
  <tr>
    <td valign="top" width="50%">
      <img
        src="docs/store/assets/order.webp"
        alt="The Tag order card, which lists the tags with drag handles and marks how many fit on game images and on search rows"
      >
      <br>Drag the tags you care about most to the top.
    </td>
    <td valign="top" width="50%">
      <img
        src="docs/store/assets/chip.webp"
        alt="The Kernel-level anti-cheat tag's settings with Kernel AC and KAC as its chip texts, a preview of both chips and a red badge color"
      >
      <br>Write your own chip text and pick its color.
    </td>
  </tr>
</table>

- The options page has General, Backups and Data tabs and a tab for each tag, in the tag order: alphabetical by Steam's words until you reorder them.
- A tag's tab holds the choices above and what you ignored for that tag.
- The General tab opens with sample settings to download or apply, picks the language (automatic follows the store page) and lists what you ignored for all tags. Backups holds the backup file, and Data holds Lookup results and Reset.
- The Tag order card ranks the tags for chips, the banner, summaries, the tabs and the popup. Drag a tag by its handle, click its handle and then the handle of the place it goes to, or use Space and the arrow keys. The first tags win where space runs short.

Your chip text replaces the words on the chip. The tabs, the Tag order card and the popup keep the short names. The hover card and the banner's headings keep Steam's words, and a screen reader reads your text first, then Steam's.

In the header of the toolbar popup, a power switch beside the gear turns Tag Kit off and on for every store page at once, with no reload. While it is off, no store page looks anything up or shows a tag, and the toolbar icon stays dimmed. Below the header, the popup counts the games on the page whose tags have loaded, then lists every tag with its list filter and switch. A tag's name opens its tab in the settings. The options page has the same power switch in its header. The userscript opens the same settings in a dialog from the script manager's menu, with the power switch next to the dialog's title.

<details>
<summary>More on the settings</summary>

- Lookup results counts the games kept on your device and clears them.
- Reset all settings puts every tag, chip text, chip color and the tag order back to their defaults, and keeps the power switch, your language and your ignore lists. Applying the sample settings or restoring a backup leaves the power switch as it is too. Stop ignoring everything empties the ignore lists. Each asks you to confirm first.
- "Go back" closes the settings and returns to the tab where you opened them from the popup. If that tab is gone, it closes the settings tab when the window holds other tabs, and otherwise opens the store home.
- The page remembers the last tab, and a link to `options.html#tab=drm` opens the DRM tab.

</details>

### Known gaps

- In the header's search suggestions on a game's own store page, the suggestion for that same game gets no chip. The banner on the page shows its report.

## Why

Steam's Next Fests are, I kid you not, some of my favorite times of the year. Each time, I try the demos but never get to play as many as I'd like, and I still browse every corner of the fest and wishlist a bunch of games.

Browsing a whole fest has gotten harder. The June 2026 fest listed [almost 5,000 demos](https://www.gamespot.com/articles/the-number-of-steam-next-fest-demos-this-month-is-too-damn-high/). The October one listed [about 7,000](https://www.gamespot.com/articles/ai-slop-presents-a-much-bigger-problem-than-just-flooding-steam-next-fest/), and GameSpot reported fans calling it the worst yet for games made with generative AI. In November 2026, Valve [canceled the February 2027 fest](https://www.gamespot.com/articles/februarys-steam-next-fest-canceled-after-recent-dumpster-fire/), citing the growth in games on Steam and backlogs in review and onboarding. With that many demos, I can't open every page to check what a developer disclosed.

I don't think stores can ban AI outright. It's almost impossible to prove, and plenty of people and studios already use it as a tool, including the AAA studios that fill these stores and bring in a big cut of their revenue. [Call of Duty: Black Ops 7](https://store.steampowered.com/app/3606480/) carries Steam's AI disclosure, and it's a big one. This is a multi-billion company that, along with the rest of Microsoft's gaming division, has [laid off around 3,600 people since 2019](https://www.blog.udonis.co/mobile-marketing/mobile-games/activision-blizzard-layoffs), and it now has generative AI helping out with "some in game assets" and god knows what else (I guess somebody has to do the work). All of that for what is, pardon my French, an extremely sub-mediocre franchise. And still, no one is banning Activision or stopping them from pumping out yearly-generic-shooter-slop-7 that generates billions.

What a store can do is ask for quality. Nintendo's [new eShop content guidelines](https://www.polygon.com/nintendo-switch-eshop-content-guidelines-copycat-slop/), which take effect on January 6, 2027, don't mention AI by name, but they bar most of what makes a store a chore to browse. I don't suppose we'll see AI use disclosed on Nintendo's store pages, for whatever reason, but this is still a huge W for Nintendo and for all of us customers, if you ask me.

What Nintendo's guidelines bar, quickly and simply put:

- Poor quality control: assets repeated over and over, or parts of the game that contradict each other.
- Too little game: a few limited features or the same repetitive actions, without a meaningful experience.
- Reskins: a game that reuses another one's assets, gameplay or store page without meaningful changes, even when both come from the same publisher.
- Broken releases: serious bugs or technical issues left unresolved, ports included.
- Copycats: names, images or descriptions that imitate another game or franchise without proof of the owner's approval.
- Misleading marketing: a store page or an ad that misrepresents the gameplay, the assets or the scope of the game.
- Search manipulation: titles, descriptions or other marketing written mainly to confuse customers or to game the search results.
- Mass production: a publisher that keeps releasing near-identical or misleading games without the development or testing to match.

Nintendo can hide a game from tabs such as "New Releases", turn off search for it, remove it, or close the publisher's account, which can take down all of that publisher's games.

I do find it funny how many of those boxes Pokemon ticks without AI, even if it's a long way from the pile of incremental games I see on Steam every day. I hope Valve doesn't take too long to follow Nintendo. If it's obvious you didn't spend the time or care to make your game properly, customers shouldn't have to waste their time or money on it.

More often than I'd like, a game looks great until I find out it leans heavily on generative AI for its creative work, from gameplay design to art and music. For me, creative work done with AI is a hard stop.

I couldn't find an extension that covered every corner of the store and let me preview and review what a developer reported right from the list, without opening the game's page. So I built one. I know this is "querer ponerle puertas al campo" (trying to put doors on an open field), but it's the best I can do, and more importantly, it's fun :)

Once I got that working in place, I thought "why not also flag all the other annoying stuff I keep checking manually like kernel-level anti-cheat (KLAC) and 3rd-party accounts?". If you browse the store the same way, I hope you find it useful too :)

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

A chip appears only when Steam's data carries one of the tags that are on and that tag's "Badge on games" switch is on. A game whose developer reported nothing for a tag, or for which Steam sent no data, gets no chip, and no other mark stands in for one. A missing AI chip means Steam's data for the game lacks an AI Generated Content Disclosure, or the lookup got no answer. It says nothing about how the game was made.

The Steam Deck and Steam Machine tags work the same way: a game Valve has not rated gets no chip. Each one tags only the rating chosen under "Value to tag" in its tab, Unsupported at first. A Verified or Playable game gets no chip until you choose that rating.

Family Sharing is the one tag that can also show a missing feature; "Tag details" under [What it does](#what-it-does) says when. It starts with only "Not Available" ticked under "Values to tag". Tick "Available" there to get a "Family Sharing" chip on games that list it.

A game you ignored shows no chip for the tags you ignored it for, and the same goes for games by a developer or publisher you ignored. The settings list what you ignored.

</details>

<details>
<summary><strong>What do Show, Dim and Hide do?</strong></summary>

Each tag has its own list filter: "Games with this tag" in its settings tab, and the Show, Dim and Hide control on its row in the toolbar popup or the userscript's quick settings.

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

The userscript opens its settings from the script manager's menu, under "Settings". The "Quick settings" entry above it shows every tag's list filter and switch on one screen, like the extension's toolbar popup. Changes apply on the open page without a reload, apart from the language, which applies on the next page load. Other open store tabs pick them up at once, unless the script manager lacks `GM_addValueChangeListener`. Then those tabs apply them on their next page load, and the dialog says so.

</details>

<details>
<summary><strong>Why isn't it on Edge Add-ons?</strong></summary>

It's still in my backlog. Until then, Edge can install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/ai-reporter-for-steam/jpbjlfnkdmmdccfiocblhkjdejaihnkp): open the page in Edge, select the button to get the extension, and choose Allow if Edge asks about [extensions from other stores](https://support.microsoft.com/en-us/microsoft-edge/add-turn-off-or-remove-extensions-in-microsoft-edge-9c0ec68c-2fbc-2f2c-9ff0-bdc76f46b026).

Having interacted with Microsoft's marketplace, I can confidently say that at least one of these three things is true:

1. It was engineered to torment us.
2. Edge can install Chrome extensions, so I don't see a big win in maintaining another listing.
3. Anyone using Edge should really consider moving out of there, to [Zen](https://zen-browser.app/) if you want my 2 cents. Like, ASAP.

</details>

<details>
<summary><strong>What is the text at the top of the toolbar popup?</strong></summary>

The first time you open the popup, a short intro sits under its header and explains the switches and the list filters. After an update, the header says "Updated to" and the new version, with a "What's new" link to the release notes on GitHub. Each shows once, and the userscript shows neither.

</details>

<details>
<summary><strong>Why is the toolbar icon dimmed?</strong></summary>

The extension runs only on `store.steampowered.com`, so the icon is dimmed on other tabs and in full color on store tabs. While the power switch in the popup is off, the icon is dimmed on store tabs too. The popup and its switches work on any tab.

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

Contributions are welcome. Open an issue with one of the [issue forms](https://github.com/jrv97/tag-kit-for-steam/issues/new/choose) before you write a change, so we can agree on it first. [CONTRIBUTING.md](CONTRIBUTING.md) covers the setup, the tasks, translations, changelog fragments, releases and the branch, commit and pull request conventions.

### On large language models

You can use LLMs to write code for this project, but I require contributors to understand what they push. I won't spend time reviewing low-effort work or raw, unoptimized LLM output. Before you open a pull request:

- read every line of the diff and be ready to explain any of it in review;
- run `mise run ci` and make it pass;
- trim the change to what the issue asks for.

## Build from source

CONTRIBUTING.md has the [build steps](CONTRIBUTING.md#build-from-source) for store reviewers and anyone who wants to reproduce a release.

## Prior art and thanks

No code is copied from any of these projects. Ideas that shaped this one are credited here, and two projects are listed for comparison only.

- [AI warning for Steam](https://github.com/seeeeew/aiwarningforsteam) by seeeeew: the low-permission manifest, separate cache lifetimes for positive and negative results, the idea of an automated check for heading changes, and a control for the list filter on the search page itself.
- [Steam AI Games Indicator](https://github.com/Pierre-Demessence/SteamAIGamesIndicator) by Pierre-Demessence: badging every surface, including wishlist and home capsules, guarding against age gates before trusting a negative, serial requests with a delay, and a hide option inside the search page's own filters.
- [AI Generated Content Filter for Steam](https://github.com/SoBloxsy/AI-Content-Hider-for-Steam) by SoBloxsy: falling back from hiding to highlighting where hiding breaks a list.
- [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam): ideas only (handling both classic and React store pages, one module per feature, the request for a dismissible banner, and a note on package pages about what the included games carry). It is GPL-3.0 licensed, and nothing from it is used in any form.
- [uBlock Origin](https://github.com/gorhill/uBlock) by Raymond Hill: the dimmed toolbar icon on pages where the extension does nothing, and the idea of one power switch for the whole extension. It is GPL-3.0 licensed, and nothing from it is used in any form.
- [Slop-Inator](https://github.com/Dysnomia-Studio/slopinator) by Dysnomia Studio: listed for comparison. It shaped no part of this project.
- [Enhanced Steam](https://github.com/jshackles/Enhanced_Steam) by Jason Shackles: listed for comparison. Its development ended in 2019, and Augmented Steam continues from it. It is GPL-3.0 licensed, and nothing from it is used in any form.

## How it was built

I built this extension with [Claude Code](https://claude.com/claude-code) and Claude Design. I made the decisions, and the [ADRs](docs/adr) record the ones that had real alternatives. The code itself was written with Claude's help, because I wouldn't have time to work on this otherwise, and I've desperately needed this forever. I used Claude Design for the look of the chips, the banner, the hover panel and the settings.

## Not affiliated with Valve

Tag Kit for Steam is an independent project. It is not affiliated with, endorsed by or sponsored by Valve Corporation. Steam and the Steam logo are trademarks of Valve Corporation.

## License

MIT. See [LICENSE](LICENSE). The licenses of the bundled library and of the icon artwork, which derives from Lucide and Simple Icons, are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
