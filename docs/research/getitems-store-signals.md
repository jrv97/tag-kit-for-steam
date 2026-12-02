# GetItems store signals: stale Early Access notes, SteamOS and Frame ratings, child apps

## Executive summary

Researched 2026-12-02 for issue Spike GetItems for Early Access notices, device ratings and soundtracks (#148). GetItems carries the Steam Frame and SteamOS ratings in the `platforms` section the extension already requests, and the separate compat report is not needed. It does not carry Valve's stale Early Access note: that note exists only as server-rendered, localized text on the app page, and Valve's rule rests on a build time no public surface exposes. Soundtracks (`type` 11), demos (1) and DLC (4) come back as items of their own with their own AI disclosure, which often differs from the game's, and the current per-app reading is correct. Decisions: build the stale note from the page after an ADR picks the surface; build Frame and SteamOS, with an ADR 0015 amendment for SteamOS's own rating words; change nothing for child apps.

## Research questions

### RQ1: Does GetItems carry Valve's stale Early Access notice?

No. Note: [rq1-early-access-stale-notice.md](getitems-store-signals/rq1-early-access-stale-notice.md).

- No GetItems field under any `data_request` flag, and no protobuf field, marks staleness or a last build or update time. `extra_details.early_access` holds only the questionnaire answers.
- The app page renders `#earlyAccessBody > div.likely_stale` with Valve's sentence, for example "Note: The last update made by the developers was over 10 years ago. The information and timeline described by the developers here may no longer be up to date." Steam localizes it.
- Valve's rule counts default-branch builds as well as update events, per Valve's statement to PC Gamer. The `last_update_event` time the extension reads (ADR 0018) is absent on both stale pages and cannot reproduce the rule.
- Decision: build, reading Valve's sentence from the page as text with Valve as the source. An ADR amending ADR 0018 must first choose between the open page only and fetched pages for listings inside the app-page budget; the note recommends the second.

### RQ2: Does GetItems carry the Steam Frame and SteamOS ratings?

Yes, in `platforms`. Note: [rq2-steamos-and-frame-ratings.md](getitems-store-signals/rq2-steamos-and-frame-ratings.md).

- `steam_os_compat_category` and `steam_frame_compat_category` sit next to the Deck and Machine fields and match the compat report on every app compared.
- Steam's words: "Steam Frame Standalone Compatibility" with Verified, Playable and Unsupported; "SteamOS Compatibility" with Compatible (2) and Unsupported (1). SteamOS never took the value 3 in 233 items.
- Decision: build both as kinds Valve computes. Frame fits `compatKind` unchanged. SteamOS needs per-kind rating words and an ADR 0015 amendment first.

### RQ3: How do soundtracks, demos and DLC of games that report AI use come back?

Each as its own item with its own disclosure. Note: [rq3-soundtracks-demos-dlc.md](getitems-store-signals/rq3-soundtracks-demos-dlc.md).

- Soundtracks are `type` 11 with `extra_details.music_album`; 6 of 13 soundtracks of disclosing games report AI themselves, and one soundtrack reports it while its game does not.
- DLC report per app: all DLC of ARC Raiders, 16 of 48 for Call of Duty, and on Stellaris only DLC released from 2024-05-07 on.
- All four demos of disclosing games repeat the disclosure; the extension's full-game lending covers a demo that does not.
- Decision: drop any change. Lending a game's disclosure to a soundtrack or DLC would claim more than Steam's data for that app.

## Recommendations

- Write the ADR for the stale Early Access note (amends ADR 0018) and the ADR 0015 amendment for SteamOS before code. The Frame kind can go ahead under ADR 0015 as it stands.
- Capture fixtures with the Frame and SteamOS fields (Portal 2, ELDEN RING, Vampire Survivors for Frame 2) and an app page with `likely_stale` (Cavern Kings) when that work starts.
- The repo fixture `search-roguelike-50.json` records Greedy Spin (4529660) as reporting AI; the live record no longer does. Cached verdicts follow the kind's TTL, so nothing breaks, but the fixture is no longer a live mirror.

## What stays open

- Valve's own published wording of the stale-note rule; only a press quote was found.
- Whether SteamOS can ever be 3, and the month form of the stale note ("over 13 months ago"), neither seen first-hand.
- `dlc_parent_appids` on Call of Duty DLC: a DLC with several parents follows only `parent_appid` in the ignore lists.

## Sources

- https://www.pcgamer.com/software/platforms/steam-now-warns-you-if-that-early-access-game-youre-eyeing-up-has-been-abandoned-by-its-devs: Valve's stale-note rule as quoted to PC Gamer.
- https://raw.githubusercontent.com/SteamDatabase/Protobufs/master/webui/common.proto: `StoreBrowseItemDataRequest`, `StoreItem`, `StoreItem_ReleaseInfo`, `StoreItem_ExtraDetails_EarlyAccess`, `StoreItem_Platforms`.
- https://api.steampowered.com/IStoreBrowseService/GetItems/v1: keyless reads with every `data_request` flag; the saved request is `posting/getitems/07-all-sections.posting.yaml`.
- https://store.steampowered.com/app/321830/ and the other app pages named in the notes: the `likely_stale` block and the compatibility dialog.
- https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=620 (also 413150, 1245620, 1172470): the compat report.
- https://store.steampowered.com/api/appdetails and https://store.steampowered.com/search/?category1=990: DLC, demo and soundtrack lists used to find child apps.
