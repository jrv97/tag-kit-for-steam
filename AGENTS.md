# Tag Kit for Steam

An MV3 extension for Chromium-based browsers and Firefox, plus a Tampermonkey/Violentmonkey
userscript, built from one TypeScript core, that tag Steam store items: AI Generated Content Disclosure, anti-cheat, 3rd-party DRM, 3rd-Party Account, 3rd-party EULA, PvP, In-App Purchases, Steam Deck Compatibility, Steam Machine Compatibility, Family Sharing and Early Access.

## Working knowledge (docs/)

- Plans: `docs/plans/<slug>.md`, one per piece of work, with a status header (draft, active, done, dropped).
- Research: `docs/research/<topic>.md` summary plus `docs/research/<topic>/rqN-<slug>.md` notes.
- Journal: `docs/journal/YYYY-MM-DD.md`, append-only, one line per unit of work.
- Drafts: `docs/drafts/` holds prose in progress; `*.review.md` sidecars are git-excluded.
- Decisions: `docs/adr/`, MADR format in `.mdx`, one ADR per choice with real alternatives.
- Design: `docs/design/` holds the UI tokens and component specs; `assets/icons/` the icons.
- `docs/TASKS.md` is personal and untracked; never commit it.

## Project rules

These are hard rules. A change that breaks one needs an ADR first.

1. **Privacy.** App IDs leave the browser only for Valve hosts the user is already on:
   `api.steampowered.com` (GetItems) and `store.steampowered.com` (app pages). Every such request
   uses `credentials: "omit"`. No analytics, no third-party hosts, no seed lists, no server of our
   own.
2. **No remote code.** No `eval`, `new Function`, remote scripts or remote selector logic. Bundles
   are not minified.
3. **Permissions.** `storage` plus content-script matches on `https://store.steampowered.com/*`.
   No `host_permissions` unless an ADR says otherwise. One background script (a service worker in
   Chromium, an event page in Gecko) sets the toolbar icon of store tabs and does nothing else
   (ADR 0027); any other background work needs an ADR.
4. **Semantics.** Three verdict states: disclosed, not disclosed, unknown. Unknown is never stored
   or shown as not disclosed. An item without `extra_details`, or without a section a kind reads,
   is unknown; an item with them and no key for a kind is not reported. Only a kind read from
   Valve's own computed category list may derive a value from a non-empty list that lacks its
   category, under the conditions of an ADR (ADR 0016). Neither state nor a derived value renders
   as "none", "no" and the kind, "DRM-free" or "no anti-cheat", with one exception (ADR 0016,
   amended): Family Sharing's derived value may read "No Family Sharing" on its chip and "Family
   Sharing is not supported for this game" in the hover card, which then always closes with
   "According to the features Steam lists for this game". No other kind, and no
   developer-declared kind, has such an exception. A tag uses Steam's own words for its kind and
   names its source: the developer, or Valve for what Valve computes. Our own copy never says
   "uses AI", "AI-free" or "no AI", and states nothing about a game beyond Steam's words and data,
   apart from that qualified exception. The developer's own text is rendered verbatim, set as text
   nodes and never parsed as HTML; a field Steam stores as BBCode shows Steam's formatting
   for a fixed set of tags, with a link's words but no link, no picture and a stand-in for a
   spoiler's words (ADR 0030). A person may replace a kind's chip text with their own words (ADR 0017); the hover card, the banner's
   headings, the settings heading and the package summary keep Steam's words, every chip's
   accessible name begins with the chip's visible text and then gives Steam's words, and the
   person's text is rendered through `textContent` and never enters a catalog.
   A tag also has a key, our short name, which names it only where the settings navigate: the
   tab labels, the Tag order rows and the toolbar popup's rows (ADR 0023). Steam's heading stays
   wherever the tag makes its claim: the hover card, the banner, the tab panel's title, the
   package summary and every accessible name, after the visible text. A key or a description of
   ours describes the tag and never claims more about a game than Steam's data.
5. **Core purity.** `src/core` uses only DOM and web standards and never names `chrome`, `browser`
   or `GM`. Platform code lives in `src/platform/`.
6. **Originality and credit.** No code is copied from other AI-disclosure extensions, and nothing
   from GPL projects such as Augmented Steam. Ideas are credited in the README.
   `THIRD_PARTY_NOTICES.md` lists the licenses of bundled dependencies and of third-party artwork in
   the bundle.
7. **One version source.** The `package.json` version feeds both manifests and the userscript
   header. Feature changes never edit it; the release pipeline does.
8. **Repo hygiene.** Repo text is ASCII with normal capitalization and no em dashes (non-English
   catalogs and non-English store listings excepted, ADR 0033). Branches are `<type>/<slug>`.
   Commits follow Conventional Commits 1.0.0 with the types `feat`, `fix`, `refactor`, `perf`,
   `style`, `test`, `docs`, `build`, `ops`, `chore` (CI changes are `build`), and carry no trailers.
9. **i18n from day 1.** Every user-visible or logged message (UI copy, errors, warnings, notices,
   ARIA labels, tooltips, manifest and userscript names and descriptions) lives in a message
   catalog under `src/locales/`, keyed and typed. Code and tests read copy from the catalog and
   hold keys, never copy: a test takes its expected text from `t(key, params)` or the catalog
   JSON. `scripts/check_i18n.py` fails on catalog text typed as a string literal under `src/` or
   `tests/`; `tests/locales/` and `tests/fixtures/` are exempt. Allowed literals: identifiers,
   selectors, URLs, storage keys, CSS class names, and detection constants such as Steam's own
   `AI Generated Content Disclosure` heading.
10. **Strict static typing.** No `any`, explicit or implicit. Untrusted input is `unknown` until a
    validation schema turns it into a typed value. No type assertions other than `as const`, no
    non-null assertions, no `@ts-ignore` or `@ts-nocheck`. Branded types for domain IDs,
    discriminated unions with exhaustive checks, `readonly` by default.
11. **SOLID and DRY.** One module, one reason to change. New store surfaces are new placement
    entries and new detection sources are new detector links; the scanner and the chain are not
    edited for them. Every port implementation passes the shared contract tests. Ports stay small.
    Core depends only on ports; the extension content scripts, the background script and the
    userscript entry are the only shipped composition roots (`src/platform/dev/inject.ts` is a
    dev-only root, never packaged).
    Before writing new code, check whether existing code can be refactored to cover the case.
12. **Library check first.** Before building anything non-trivial, look for a library that does it
    and study it (size, types, maintenance, license, whether we need it at all). Record the outcome
    in the ADR or PR description.
13. **Efficiency.** Performance and memory are requirements:
    - one GetItems request per batch of up to 50 unseen app IDs, none for cached verdicts;
    - after the first pass, scan only added DOM subtrees; batch DOM reads before writes; dim and
      hide are CSS attribute selectors; no polling;
    - `WeakSet`/`WeakMap` keyed by elements, no per-node closures or listeners, a bounded
      in-memory cache, observers disconnected on `pagehide`;
    - bundle size and scan-time budgets are enforced by checks.
14. **mise is the only toolchain manager and task runner.** Local development, Git hooks, CI and
    release pipelines all run `mise run <task>`. Every tool is pinned in `mise.toml`; JavaScript
    libraries loaded from `node_modules` (esbuild, TypeScript, oxlint, valibot, vitest) are
    exact-pinned in `package.json` and the lockfile. Non-trivial logic lives in `scripts/` as `.sh`
    (short glue) or `.py` (anything with logic), called only from mise tasks; lint configuration
    such as the oxlint plugin in `lint/` is not task logic. `package.json` holds dependencies and
    no scripts. The pre-commit hook runs `mise run precommit`; the pre-push hook runs
    `mise run prepush`.
15. **Formatting.** Line width 100 for every file we own: TypeScript, JSON, CSS, HTML, YAML, TOML,
    Python and shell. Markdown and MDX are formatted for structure only; prose is not wrapped.
    `precommit` formats staged files and re-stages them; `prepush` and CI reject unformatted
    files. Captured fixtures, the lockfile and `LICENSE` are excluded.
16. **Secrets.** `STEAM_API_KEY` is read only by development scripts, only from the environment.
    It is never committed, logged, written into fixtures or bundled; a build check fails if its
    value appears in `dist/` or `artifacts/`. Release secrets live in GitHub environments.
17. **Tests.** Fewer, better tests. All test data comes from one factory, `make` in
    `tests/helpers/factory.ts`, plain strings and numbers included; its builders take overrides.
    All test doubles come from `fake` in `tests/helpers/fakes.ts`. Before writing a builder or a
    fake, check those two for one to reuse or extend. Fold near-duplicate cases into one
    table-driven test (`it.each`) over factory output, with no conditional logic in its body. A
    behavior every platform has is one test over a strategy per platform, such as a contract in
    `tests/contracts/`. Repeated setup moves into a helper; a test body shows only what differs
    for its case. Assert behavior through the public surface, one idea per test, and never add a
    test that restates another.
18. **Layout stability.** Turning something off never changes the layout of the page that shows
    it. A control that a switch turns off stays in place at the same size, disabled (a disabled
    `fieldset` or the `disabled` attribute) and dimmed by a CSS state selector; it is never hidden,
    removed or collapsed, and the switch itself stays usable. An empty list draws its empty-state
    line where the list would be. Messages for a failed save or an invalid value, and Reset buttons
    that follow a field's own value, are outside this rule. It covers the options page, the toolbar
    popup and the userscript dialog.

## Development browsers

- Gecko testing uses Firefox Nightly only, through a dedicated profile. The regular Firefox
  install is personal: never launch it, install into it, or touch its profiles.
- Chromium (not the regular Chrome release) is the project's Chromium browser and is used only for
  this project; loading the unpacked build there is fine.
- Machine-specific paths (`TKS_GECKO_BIN`, `TKS_GECKO_PROFILE`, `TKS_CHROMIUM_BIN`,
  `TKS_CHROMIUM_PROFILE`) live in the gitignored `mise.local.toml` of the main checkout. Edit it
  there; `.worktreeinclude` copies it into each new worktree, and an older worktree copies it by
  hand.
- The Claude desktop app's built-in browser cannot load extensions; agents use it to inject the
  dev bundle (`dist/dev/inject.js`) for smoke tests on live store pages.

## Workflow

- Trunk-based: every change reaches `main` through a PR from its own `<type>/<slug>` branch,
  squash-merged with the PR title (a Conventional Commit header) as the commit message.
- Sessions spawned for a piece of work run in their own Git worktree and branch, never in the
  shared checkout. They push and open the PR; the main session reviews and merges.
- Every Claude Code task loads the taste skills (`ecc:taste`, `taste-skill:design-taste-frontend`)
  and the frontend guideline skills (`ecc:frontend-patterns`, `ecc:frontend-a11y`,
  `web-design-guidelines`) before it starts work.
- Before a PR merges, its session runs a review round in parallel subagents, as many as the change
  needs: the skills above, `simplify`, `ecc:code-review`, `engineering:code-review` and
  `mattpocock-skills:code-review`, a tests subagent that drops filler tests and folds near-duplicates
  into one `it.each` (rule 17), and a SOLID and DRY subagent (rule 11). The PR body lists the
  findings it applied and the ones it dropped, with a reason for each.
- After a merge: archive the session, remove its worktree and branch, and rebase any open branch
  that the merge left behind onto `main`.
- PR descriptions carry no AI attribution or trailers.
- Renovate (ADR 0021) runs once a week and opens one dependency PR on a `build/` branch with
  every update; only security fixes come apart. The PR auto-merges once CI passes when every
  update in it is a minor, patch or digest; a major, mise's own update or a runtime dependency
  makes it wait for a review like any PR. A runtime dependency update also needs a changelog
  fragment, or the release never carries it (ADR 0035).
- CodeRabbit reviews a PR only when asked through an `@coderabbitai review` comment
  (`.coderabbit.yaml`). Sessions never post that comment.
- On GitHub, sessions may push branches, open PRs, add labels and close superseded PRs. They
  change repo settings only after explicit approval. They post no comments, reviews or issues.
- Plans in `docs/plans/` and research in `docs/research/` stay committed in this repo, since ADRs
  link to the research. Code never references either.
- Main tasks: `mise run setup` once per clone, then `fmt`, `lint`, `typecheck`, `test`, `build`,
  `check`, `ci`; `dev`, `run-gecko`, `run-chromium` to try builds; `e2e` (local only) to drive them; `change-new` for changelog notes.
