# RQ3: How do soundtracks, demos and DLC of games that report AI use come back?

Researched 2026-12-02. Tags and call setup as in [rq1](rq1-early-access-stale-notice.md). "Reports AI use" means the item's `extra_details` has `content_survey_ai_notes` or `ai_generation_service`, the two keys the AI kind reads (`src/core/kinds/ai.ts`). Child apps were found through `appdetails` DLC and demo lists of AI-disclosing games, and through the store's soundtrack search (`/search/?category1=990`) for "roguelike", "visual novel", "anime", "Call of Duty" and "ARC Raiders", plus the one AI-reporting soundtrack among the first 50 results for "soundtrack". Each child's `related_items.parent_appid` was then read and the parent fetched in a second GetItems call.

## Answer in short

- Every soundtrack, demo and DLC comes back as its own item, with its own `extra_details`, and points to its game through `related_items.parent_appid`. `type` is 11 for a soundtrack, 1 for a demo and 4 for a DLC.
- The AI disclosure belongs to each app, not to the family. A child of a disclosing game often lacks one, and once a child disclosed while its game did not. Soundtracks: 6 of 13 with a disclosing game carry their own. DLC: from all to about a third, per publisher and release date. Demos: 4 of 4.
- The tagger already does the right thing. A soundtrack and a DLC show their own record; a demo shows its own disclosure, or its full game's marked "For the full game" when it has none (ADR 0014 and the `full-game.ts` detector).
- Decision: drop any change. Lending a game's disclosure to its soundtrack or DLC would state more than Steam's data for the child, against rule 4.

## Findings

### 1. Shape of each child type

- Soundtrack: `type` 11, `related_items.parent_appid` set, `extra_details` with `music_album.tracks[]` (disc and track number, name, `duration_seconds`) and no `content_survey_*` key on The Alters: Original Soundtrack (3237500) and Heartbound - OST (776560). Both soundtracks have every `platforms` rating at 0 and no `is_early_access` (verified from source: https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=%7B%22ids%22%3A%5B%7B%22appid%22%3A1601570%7D%2C%7B%22appid%22%3A3237520%7D%2C%7B%22appid%22%3A3237500%7D%2C%7B%22appid%22%3A2456740%7D%2C%7B%22appid%22%3A5566040%7D%2C%7B%22appid%22%3A3887680%7D%2C%7B%22appid%22%3A776560%7D%5D%2C%22context%22%3A%7B%22language%22%3A%22english%22%2C%22country_code%22%3A%22US%22%7D%2C%22data_request%22%3A%7B%22include_assets%22%3Atrue%2C%22include_release%22%3Atrue%2C%22include_platforms%22%3Atrue%2C%22include_all_purchase_options%22%3Atrue%2C%22include_screenshots%22%3Atrue%2C%22include_trailers%22%3Atrue%2C%22include_ratings%22%3Atrue%2C%22include_tag_count%22%3Atrue%2C%22include_reviews%22%3Atrue%2C%22include_basic_info%22%3Atrue%2C%22include_supported_languages%22%3Atrue%2C%22include_full_description%22%3Atrue%2C%22include_included_items%22%3Atrue%2C%22include_assets_without_overrides%22%3Atrue%2C%22apply_user_filters%22%3Atrue%2C%22include_links%22%3Atrue%2C%22include_extra_details%22%3Atrue%7D%7D). All 135 soundtrack search results read had `type` 11 (verified from source, GetItems reads of section 3). The protobuf types `StoreItem.type` as an enum without naming its values, so "11 is a soundtrack" rests on these reads (unverified in the schema: https://raw.githubusercontent.com/SteamDatabase/Protobufs/master/webui/common.proto).
- Demo: `type` 1 with `parent_appid`; the game lists it under `related_items.demo_appid` and `related_items.demos` (verified from source, GetItems of Heartbound 567380 and its demo 631890, KIKICAPS 2514910 and its demo 3018880, same flags).
- DLC: `type` 4 with `parent_appid`. Call of Duty DLC also carry `dlc_parent_appids`, a list of two app IDs besides the parent (for example 4435490 and 1962663 on 5008910) (verified from source, GetItems of the Call of Duty DLC in section 3).

### 2. Demos

| Demo    | Game                  | Game reports AI | Demo reports AI |
| ------- | --------------------- | --------------- | --------------- |
| 4531270 | Waifuro (4431800)     | yes             | yes             |
| 4652120 | Greedy Spin (4529660) | no              | no              |
| 5360920 | RUNGEON (5269270)     | yes             | yes             |
| 5284150 | WANGZHA (5271980)     | yes             | yes             |
| 5462340 | CLACKPOT (5383550)    | yes             | yes             |

Verified from source: GetItems of the five demos and the five games with all flags. The games came from the repo fixture `tests/fixtures/getitems/search-roguelike-50.json`, which records Greedy Spin as reporting AI; the live read no longer has either key, so a developer can withdraw a disclosure after the fact.

### 3. DLC and soundtracks

DLC of disclosing games (verified from source, GetItems of each game's `appdetails` DLC list, first 50 IDs at most: https://store.steampowered.com/api/appdetails?appids=1938090&cc=US&l=english and the same for 1808500, 2073850, 281990, 3274580, 2456740, 5466110):

| Game                           | DLC read | DLC reporting AI |
| ------------------------------ | -------- | ---------------- |
| ARC Raiders (1808500)          | 7        | 7                |
| THE FINALS (2073850)           | 4 of 46  | 4                |
| Call of Duty (1938090)         | 48       | 16               |
| Stellaris (281990)             | 32       | 13               |
| Anno 117: Pax Romana (3274580) | 7        | 6                |
| inZOI (2456740)                | 2        | 2                |
| ZOLGE STATION (5466110)        | 1        | 1                |

- On Stellaris every DLC with a Steam release date from 2024-05-07 on reports AI, and none released before does (verified from source, `release.steam_release_date` of the same read). Call of Duty's Call of Duty Endowment packs report none while Black Ops 7 and Modern Warfare 4 packs do (verified from source, same read). The text is per app as well: the DLC copies on ARC Raiders and THE FINALS match the game's opening words, and the Ski Lines soundtrack's note is about music production (verified from source, section 3 soundtrack read).
- A DLC of a game that does not report AI (The Alters: Last Variable, 3237520) does not report it either (verified from source, URL in section 1).

Soundtracks, 135 read, each against its game (verified from source, GetItems of the soundtrack IDs from the store's soundtrack search, then of their parents):

| Game reports AI | Soundtrack reports AI | Count |
| --------------- | --------------------- | ----- |
| no              | no                    | 121   |
| yes             | no                    | 7     |
| yes             | yes                   | 6     |
| no              | yes                   | 1     |

- Yes and no: Winged Sakura: Mindy's Arc (331550), A Wasteland Robot (2236510), Pattern Survivors (3807990), GINKA (3808560), Demonic Mahjong (4027650), Luctus (4069820), Call of the lake (4502850).
- Yes and yes: Twilight - Eternity (4563120), SHULERO (4688270), Lastgirl Survivor (4757910), Yokai Art 2 (4812500), House of Pips (5305610), Ski Lines: Trail Map (5544880).
- No and yes: the soundtrack 3197660 of game 2002430.

### 4. What the tagger does today

- Each app's verdict comes from its own item; `related_items.parent_appid` and `type` 1 are stored as relations (`src/core/detect/getitems.ts`, `src/core/kinds/verdicts.ts`).
- Only a demo borrows: `full-game.ts` keeps the demo's own disclosure, takes the game's when the demo has none and marks it `fullGame`, and leaves unknown when the game is unknown (`src/core/detect/full-game.ts`).
- A DLC follows its base game only in the ignore lists (`src/core/ignored.ts`), and ADR 0015 says a DLC never borrows its base game's rating. Family Sharing is derived for `type` 0 alone (`src/core/kinds/family.ts`), so a soundtrack never gets "No Family Sharing".
- No code branches on `type` 11. A soundtrack with `extra_details` and no AI key is "not reported", the rule 4 reading for an item with details and no key.

## Decision

Drop it: no product change.

- Soundtracks: tag from the soundtrack's own record. Seven of thirteen soundtracks of disclosing games say nothing about AI, and one discloses on its own, so lending the game's disclosure would put Steam's words on an app whose developer did not write them there.
- DLC: same reasoning; the Call of Duty and Stellaris splits show the developer answers per DLC.
- Demos: keep the current lending. A demo is a slice of its full game, the lent value says "For the full game", and all four demos of disclosing games repeat the disclosure anyway.
- `dlc_parent_appids` is noted for the ignore lists (a DLC with two parents follows only `parent_appid` today). No change is proposed here.
