# RQ2: Does GetItems carry the Steam Frame and SteamOS ratings?

Researched 2026-12-02. Tags and call setup as in [rq1](rq1-early-access-stale-notice.md). Store dialog text was read signed out in a browser, from the compatibility dialog that the "Learn more" link under "Steam Deck Compatibility" opens, one tab per device.

## Answer in short

- Yes. `platforms` (`include_platforms`, a section the extension already requests for the Deck and Machine kinds) carries `steam_os_compat_category` and `steam_frame_compat_category` next to `steam_deck_compat_category` and `steam_machine_compat_category`. The compat-report endpoint that rq5 of the disclosure-kinds research found is not needed.
- GetItems values match the report's `steamos_resolved_category` and `frame_resolved_category` on every app compared.
- Steam Frame uses the Deck's scale and words (Verified, Playable, Unsupported) under the heading "Steam Frame Standalone Compatibility". SteamOS has its own words: 2 is "Compatible" and 1 is "Unsupported", under "SteamOS Compatibility". No item in 233 read had a SteamOS value of 3.
- Decision: build both as kinds Valve computes (ADR 0015). Frame fits `compatKind` as it is. SteamOS needs rating words of its own, which the shared `FACETS` list in `compat.ts` cannot express; ADR 0015 needs an amendment for that first.

## Findings

### 1. The fields

- The protobuf `StoreItem_Platforms` declares `steam_deck_compat_category = 11`, `steam_os_compat_category = 12`, `steam_frame_compat_category = 13` and `steam_machine_compat_category = 14`, each an `int32` described as an enum (verified from source: https://raw.githubusercontent.com/SteamDatabase/Protobufs/master/webui/common.proto, read 2026-12-02).
- Live values for six apps (verified from source: https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=%7B%22ids%22%3A%5B%7B%22appid%22%3A1172470%7D%2C%7B%22appid%22%3A1245620%7D%2C%7B%22appid%22%3A359550%7D%2C%7B%22appid%22%3A5072580%7D%2C%7B%22appid%22%3A620%7D%2C%7B%22appid%22%3A413150%7D%5D%2C%22context%22%3A%7B%22language%22%3A%22english%22%2C%22country_code%22%3A%22US%22%7D%2C%22data_request%22%3A%7B%22include_assets%22%3Atrue%2C%22include_release%22%3Atrue%2C%22include_platforms%22%3Atrue%2C%22include_all_purchase_options%22%3Atrue%2C%22include_screenshots%22%3Atrue%2C%22include_trailers%22%3Atrue%2C%22include_ratings%22%3Atrue%2C%22include_tag_count%22%3Atrue%2C%22include_reviews%22%3Atrue%2C%22include_basic_info%22%3Atrue%2C%22include_supported_languages%22%3Atrue%2C%22include_full_description%22%3Atrue%2C%22include_included_items%22%3Atrue%2C%22include_assets_without_overrides%22%3Atrue%2C%22apply_user_filters%22%3Atrue%2C%22include_links%22%3Atrue%2C%22include_extra_details%22%3Atrue%7D%7D):

| App                                   | Deck | SteamOS | Frame | Machine |
| ------------------------------------- | ---- | ------- | ----- | ------- |
| Apex Legends (1172470)                | 1    | 1       | 1     | 1       |
| ELDEN RING (1245620)                  | 3    | 2       | 1     | 3       |
| Rainbow Six Siege (359550)            | 1    | 1       | 1     | 1       |
| Courage and Faith (5072580), untested | 0    | 0       | 0     | 0       |
| Portal 2 (620)                        | 3    | 2       | 3     | 3       |
| Stardew Valley (413150)               | 3    | 2       | 3     | 3       |

### 2. Agreement with the compat report

- `ajaxgetdeckappcompatibilityreport` gives `steamos_resolved_category` 2 and `frame_resolved_category` 3 for Portal 2 and for Stardew Valley, 2 and 1 for ELDEN RING, and 1 and 1 for Apex Legends, the same as GetItems (verified from source: https://store.steampowered.com/saleaction/ajaxgetdeckappcompatibilityreport?nAppID=620, and the same URL with `nAppID` 413150, 1245620 and 1172470).
- The report adds per-test tokens (for example `#SteamFrame_TestResult_UnsupportedAntiCheatConfiguration` on ELDEN RING and Apex Legends, `#SteamOS_TestResult_GameStartupFunctional` on Portal 2) that GetItems lacks (verified from source, same URLs). The tagger draws one rating per device (ADR 0024) and needs none of them.

### 3. Spread of values

- Across 233 distinct items read for this spike (games, demos, DLC, soundtracks), SteamOS took only 0, 1 and 2, and Frame took 0 to 3. Every demo, DLC and soundtrack had 0 on both (verified from source, the GetItems reads of this note and of [rq3](rq3-soundtracks-demos-dlc.md)).
- Frame 2 appeared on Nocturne (1374860), Kingdom Come: Deliverance II (1771300), Vampire Survivors (1794680) and over the hill (2929250) (verified from source, same reads).
- Whether SteamOS can ever be 3 is open. The dialog text in section 4 says the SteamOS rating is based on Deck results, and no 3 was seen (unverified).

### 4. Steam's words

English dialog text, signed out (verified from source: https://store.steampowered.com/app/620/?l=english, https://store.steampowered.com/app/1245620/?l=english, https://store.steampowered.com/app/1172470/?l=english, https://store.steampowered.com/app/1794680/?l=english):

- Tab headings: "Steam Deck Compatibility", "Steam Machine Compatibility", "SteamOS Compatibility" and "Steam Frame Standalone Compatibility".
- Frame: Portal 2 "is Verified on Steam Frame in standalone mode", Vampire Survivors "is Playable on Steam Frame in standalone mode", ELDEN RING and Apex Legends "is Unsupported on Steam Frame in standalone mode".
- SteamOS: Portal 2 and ELDEN RING (value 2): "Based on Steam Deck verification results, our testing indicates that ... is Compatible with devices running SteamOS." Apex Legends (value 1): "... is Unsupported with devices running SteamOS."
- The store page itself shows only "STEAM DECK COMPATIBILITY" with the Deck rating to a signed-out visitor; the other devices appear only in the dialog (verified from source, ELDEN RING page text).

Spanish (accents dropped here for the ASCII rule; verified from source: https://store.steampowered.com/app/620/?l=spanish): "Compatibilidad con Steam Deck", "Compatibilidad con Steam Machine", "Compatibilidad con SteamOS" and "Compatibilidad con Steam Frame (ejecucion nativa)". The Frame rating word for Portal 2 is "Verificado", and SteamOS reads "Compatible".

## Decision

Build both, from `platforms`, as kinds Valve computes (ADR 0015), with no new section, host or request.

- Steam Frame: `compatKind("frame", "steam_frame_compat_category", ...)`, heading "Steam Frame Standalone Compatibility", the shared Verified, Playable and Unsupported words. It needs only catalog keys and a registry entry.
- SteamOS: heading "SteamOS Compatibility". Value 2 reads "Compatible" and 1 "Unsupported", so its facets cannot be the shared list. That takes a change to `compatKind` (per-kind facet words, and a decision on value 3 the data never showed) and an amendment to ADR 0015, which lists Frame and SteamOS as backlog.
- Both keep the existing rules: 0 is not disclosed and draws nothing, a DLC never borrows its base game's rating, each kind starts off like Deck and Machine, and ADR 0024's one rating per device with Unsupported as the default applies unchanged.
