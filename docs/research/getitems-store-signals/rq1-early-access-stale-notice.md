# RQ1: Does GetItems carry Valve's stale Early Access notice?

Researched 2026-12-02. Tags used below: `verified from source` (read first-hand in a raw response, page or file), `verified negative` (searched for and absent), `press` (stated by a news outlet quoting Valve), `unverified`. Live calls were keyless and cookie-less, sent from a US-context script (`country_code` US, `l=english` unless noted). GetItems calls set every boolean `data_request` flag the saved request `posting/getitems/07-all-sections.posting.yaml` lists, which is all of `StoreBrowseItemDataRequest` except `include_best_purchase_option` (on by default), `include_optin_registration_tags` and `included_item_data_request`.

## Answer in short

- GetItems does not carry the notice. No field, under any `data_request` flag, says that an Early Access game went stale or when its last build or update landed. The protobuf has no such field either.
- The notice is server-rendered on the app page only, as `#earlyAccessBody > div.likely_stale`, above "What the developers have to say". Steam localizes it and fills in a coarse age ("over 2 years ago").
- Valve's rule uses the time of the last build set live on the default branch, which no public surface exposes. The `last_update_event` time the extension reads today (ADR 0018) cannot reproduce it.
- Decision: build it from the app page, in Valve's own sentence. Which pages to read it from (only the open one, or fetched pages for listings) is a choice with real alternatives and needs an ADR that amends ADR 0018 first.

## Findings

### 1. Valve's rule

- Valve told PC Gamer that Steam adds a note above the developer questionnaire once more than 12 months have passed since a build was assigned to the default branch in Steamworks, or since the developer posted an update-type event (Major Update, Regular Update or Patch Notes), whichever comes first (press: https://www.pcgamer.com/software/platforms/steam-now-warns-you-if-that-early-access-game-youre-eyeing-up-has-been-abandoned-by-its-devs, update of 2025-02-06).
- The same article says a build pushed to a beta branch does not count; Heartbound's beta patch did not clear its note at the time (press, same URL). Valve's own wording of the rule was not found on a Valve host (unverified).

### 2. GetItems carries nothing for it

- Four Early Access apps read with all 17 flags: Cavern Kings (321830, notice shown), Kerbal Space Program 2 (954850, notice shown), KIKICAPS (2514910, no notice) and Heartbound (567380, no notice). `is_early_access` is true on all four, and `release` holds only `steam_release_date` and `is_early_access` (verified from source: https://api.steampowered.com/IStoreBrowseService/GetItems/v1?input_json=%7B%22ids%22%3A%5B%7B%22appid%22%3A321830%7D%2C%7B%22appid%22%3A954850%7D%2C%7B%22appid%22%3A2514910%7D%2C%7B%22appid%22%3A567380%7D%5D%2C%22context%22%3A%7B%22language%22%3A%22english%22%2C%22country_code%22%3A%22US%22%7D%2C%22data_request%22%3A%7B%22include_assets%22%3Atrue%2C%22include_release%22%3Atrue%2C%22include_platforms%22%3Atrue%2C%22include_all_purchase_options%22%3Atrue%2C%22include_screenshots%22%3Atrue%2C%22include_trailers%22%3Atrue%2C%22include_ratings%22%3Atrue%2C%22include_tag_count%22%3Atrue%2C%22include_reviews%22%3Atrue%2C%22include_basic_info%22%3Atrue%2C%22include_supported_languages%22%3Atrue%2C%22include_full_description%22%3Atrue%2C%22include_included_items%22%3Atrue%2C%22include_assets_without_overrides%22%3Atrue%2C%22apply_user_filters%22%3Atrue%2C%22include_links%22%3Atrue%2C%22include_extra_details%22%3Atrue%7D%7D).
- `extra_details.early_access` holds the six questionnaire answers (`why_bbcode`, `how_long_bbcode`, `full_version_bbcode`, `current_state_bbcode`, `pricing_bbcode`, `community_bbcode`) and nothing else on all four apps, stale or not (verified from source, same URL).
- A walk of every key path in the four items found three time values: `assets.last_modified`, `assets_without_overrides.last_modified` and `release.steam_release_date`. None of them changes with the notice: Cavern Kings has `assets.last_modified` 1637709342 (2021-11-23) and its notice says "over 10 years ago" (verified from source, same URL and section 3). No key named for staleness, updates or builds exists (verified negative, same URL).
- The protobuf matches. `StoreItem_ReleaseInfo` has release dates, `is_early_access`, `release_from_early_access_date` and `release_from_early_access_style`, and no last-update time. `StoreItem_ExtraDetails_EarlyAccess` has the six answers plus `description_bbcode`. No message in the file has a field with "stale" in its name, and the three last-update fields it does have belong to cloud, audio and dock messages (verified from source: https://raw.githubusercontent.com/SteamDatabase/Protobufs/master/webui/common.proto, read 2026-12-02).

### 3. Where the notice lives

- The English Cavern Kings page renders `<div class="likely_stale">` inside `#earlyAccessBody`, before `.devs_say`, with the text "Note: The last update made by the developers was over 10 years ago. The information and timeline described by the developers here may no longer be up to date." (verified from source: https://store.steampowered.com/app/321830/?l=english&cc=US, raw HTML without scripts).
- Kerbal Space Program 2 carries the same block with "over 2 years ago" (verified from source: https://store.steampowered.com/app/954850/?l=english&cc=US). In February 2025 PC Gamer found no notice on this game (press, URL in section 1). It has one now.
- KIKICAPS and Heartbound have no `likely_stale` element (verified negative: https://store.steampowered.com/app/2514910/?l=english&cc=US and https://store.steampowered.com/app/567380/?l=english&cc=US).
- Steam localizes the note. Spanish reads "Nota: La ultima actualizacion que realizaron los desarrolladores fue hace mas de 10 anos. Es posible que la informacion y el cronograma que describen aqui los desarrolladores ya no esten actualizados." (accents dropped here for the ASCII rule; verified from source: https://store.steampowered.com/app/321830/?l=spanish&cc=US). German is localized too (verified from source, `l=german`).
- The age is coarse. The two samples show "over 10 years" and "over 2 years"; the month form PC Gamer quotes ("over 13 months ago") was not seen first-hand (press, URL in section 1).

### 4. What the extension reads today cannot stand in for it

- ADR 0018 reads `last_update_event.rtime` from the open page, the time of the developer's latest update-type event. Neither stale page carries `last_update_event` at all, while both fresh pages do (KIKICAPS 1793121240, Heartbound 1796082180) (verified from source, the four page URLs in section 3).
- Valve's rule also counts default-branch builds. No GetItems field, page value or protobuf field found exposes that time (verified negative, sections 2 and 3). A rule of our own built on `rtime` would disagree with Valve's note whenever a developer ships builds without update posts, and rule 4 bars a claim beyond Steam's data.

## Decision

Build it, from the app page, in Valve's words.

- Source: the text of `#earlyAccessBody .likely_stale`, set through `textContent`, never parsed as HTML. It is Valve's computed statement, so the tag names Valve as the source (ADR 0015's line), and it arrives in the page language with no catalog text of our own beyond the kind's existing heading.
- Absence is not a value. A page without the element says nothing about staleness. It never reads as "actively developed", and a game outside Early Access never shows it.
- GetItems stays the source for `is_early_access`; the page only adds detail to a disclosed verdict, like the latest update post today.

An ADR has to pick the surface first, since the alternatives differ in cost and reach:

1. Open app page only. No request. The hover card of the page's own tag adds Valve's sentence. Low value, since Steam already shows the same note a few hundred pixels lower.
2. Listings too, through a fetched app page per Early Access item, inside the existing app-page budget (`DEFAULT_HTML_BUDGET`, 10 per page view) and cached with the Early Access verdict. Reaches search, wishlist and DLC rows, where the note helps most, at the price of one store request per uncached Early Access item. The fetched page must be in the page language or the sentence is not the person's.
3. Derive staleness ourselves from `last_update_event`. Rejected: misses builds and claims more than Steam's data (section 4).

Recommendation for that ADR: option 2, with option 1 falling out of the same parser.
