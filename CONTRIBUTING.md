# Contributing

Open an issue with one of the [issue forms](https://github.com/jrv97/tag-kit-for-steam/issues/new/choose) before you write a change, so we can agree on it. [AGENTS.md](AGENTS.md) holds the project's hard rules; a change that breaks one needs an ADR in `docs/adr/` first.

Read the README's [On large language models](README.md#on-large-language-models) section before you open a pull request.

## Set up

You need [mise](https://mise.jdx.dev) and Git. mise installs every other tool at the version pinned in `mise.toml`, and pnpm installs the JavaScript libraries from the lockfile. On Windows, use Git for Windows; see `mise.local.toml.example` for putting Git Bash ahead of WSL's `bash` when running tasks from PowerShell.

```bash
mise trust
mise run setup
```

`setup` installs the tools and the JavaScript dependencies, writes the pre-commit and pre-push Git hooks, and checks the browser paths. Copy `mise.local.toml.example` to `mise.local.toml` (ignored by Git) and set `TKS_GECKO_BIN` and `TKS_GECKO_PROFILE` (Firefox Nightly and a profile dedicated to this project), plus `TKS_CHROMIUM_BIN` and `TKS_CHROMIUM_PROFILE` (Chromium and its own profile).

### Tasks

These are the main tasks:

- `mise run fmt`: format every file the project owns (width 100; Markdown is formatted for structure only).
- `mise run lint`: run oxlint with type-aware rules, knip for dead exports and files, ruff, mypy, shellcheck, actionlint and zizmor.
- `mise run typecheck`: check the types with TypeScript 7.
- `mise run test`: run the unit tests in vitest with happy-dom.
- `mise run build`: build `dist/chromium`, `dist/gecko`, `dist/userscript` and the dev-only `dist/dev`.
- `mise run check`: build, then check the text, versions, message catalogs, wording, bundles and store screenshots.
- `mise run ci`: run everything CI runs. The pre-push hook runs `prepush`, which is the same without `pnpm audit`, the reproducibility check and `web-ext lint`.
- `mise run dev`: rebuild on every change.
- `mise run run-gecko` (Firefox Nightly only) and `mise run run-chromium`: build, open the browser and reload the extension after each rebuild.
- `mise run e2e`: build, then drive the extension in Chromium and Firefox Nightly (`TKS_CHROMIUM_BIN`, `TKS_GECKO_BIN`) with puppeteer-core, on a fresh profile per run. It runs headless, and `TKS_E2E_HEADED=1` shows the windows. It is not part of `ci`, because CI has neither browser; the decision to [drive the built extension with puppeteer-core](docs/adr/0020-browser-e2e-with-puppeteer-core.mdx) (ADR 0020) has the details.
- `mise run package`: write the Chromium and Gecko zips, the userscript and its `.meta.js`, and the source archive for store reviewers to `artifacts/`, then check them.
- `mise run canary`: check that live Steam still answers in the shape the detectors expect and that each app page's AI heading matches the GetItems verdict (five requests). It is not part of `ci`; the `live-pages` workflow runs it daily, and it runs before a release. A problem fails that workflow's run, which lists it in the job summary on the Actions tab.
- `mise run capture-fixtures`: refresh the public test fixtures from the live store.
- `mise run icons`: render the extension icon PNGs in `assets/icons/` from `mark-purple.svg` with headless Chromium (`TKS_CHROMIUM_BIN`).
- `mise run change-new`: add a changelog fragment. A pull request that changes `src/` or a runtime dependency needs one, unless it carries the `no-changelog-fragment` label.

### Try a build in your browser

For the quick loop, keep `mise run dev` running in one terminal and run `mise run run-chromium` or `mise run run-gecko` in another. The browser opens with the dedicated profile from `mise.local.toml`.

To test what a release ships, run `mise run package`. It writes these files to `artifacts/`:

- `tag-kit-for-steam-chromium-<version>.zip` and `tag-kit-for-steam-gecko-<version>.zip`.
- `tag-kit-for-steam.user.js` and `tag-kit-for-steam.meta.js`.
- `tag-kit-for-steam-source-<version>.zip`, the archive for store reviewers.

`<version>` is the `package.json` version, so a local package carries the number of the last release. To load a build:

- Chromium: open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and pick `dist/chromium`. Chromium cannot load the zip.
- Firefox Nightly: open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick the Gecko zip. The browser removes it on restart.
- Userscript: open `artifacts/tag-kit-for-steam.user.js` in Tampermonkey or Violentmonkey.

Run `mise run ci` before trusting a package. It adds the checks that `package` skips, such as the reproducibility check and `web-ext lint`.

## Translate

Each language is one catalog: `src/locales/<locale>/messages.json`. English (`src/locales/en/messages.json`) is the source, and Spanish (`es`) is the only other catalog.

To add a language:

1. Pick the locale code from the table in `src/core/i18n/locale.ts`. Its third column is the catalog code Steam's language maps to (`de`, `pt_BR` or `zh_CN`, for example).
2. Copy the English catalog to `src/locales/<code>/messages.json` and translate each `message`. Keep every key and every `$name$` placeholder; leave the `description` in English, since it tells the next translator where the text appears and how long it may be.
3. A message whose key ends in `_one` or `_other` is a plural. Add the categories your language needs (`_few` or `_many`, for example) next to them.
4. Add the locale to `src/core/i18n/shipped.test.ts`: its list of shipped locales, and its resolve cases, where a store page in that language now resolves to the new catalog.
5. Run `mise run check` and `mise run test`. The build picks up every catalog under `src/locales/` on its own.

To fix a translation, edit the message in that language's catalog and run the same checks.

### Use Steam's own words

A tag names its kind in Steam's words (AGENTS.md rule 4). For a message whose description asks for the word or wording Steam shows (most `kind_..._heading` keys, the rating words and some chips), open the Steam store in your language and copy the heading or label Steam shows there, letter for letter. Say in the pull request where you found it. When you could only find it in Steam's client strings, say that in the message's description, as the Spanish `kind_family_heading` does.

Most chips, the short names (`kind_..._key`) and the plain descriptions are our own words; where a description asks for Steam's wording, follow it. Keep them short, describe the tag and never claim more about a game than Steam's data says. Our copy never says a game "uses AI", is "AI-free" or has "no AI", in any language.

### The i18n check

`scripts/check_i18n.py` runs in `mise run check`, in the pre-commit hook and in CI. It fails when:

- a locale is missing a key or a placeholder that English has;
- a message has no description, or its placeholders do not match;
- a catalog says "uses AI", "AI-free" or "no AI";
- code under `src/` or `tests/` types catalog text as a string literal (AGENTS.md rule 9). Code and tests read copy through the catalog.

Non-English catalogs may use any characters. The rest of the repo is ASCII.

## Changelog fragment

A pull request that changes `src/` or a runtime dependency in `package.json` adds a changelog fragment: run `mise run change-new`, pick Added, Changed, Fixed or Removed, and write one sentence about what a person using the extension notices. A new or fixed translation counts. A pull request with nothing to note carries the `no-changelog-fragment` label instead. Never edit the `package.json` version; the release pipeline sets it.

## Branches, commits and pull requests

- Branch from `main` as `<type>/<slug>` (`feat/german-catalog`, `fix/deck-chip-width`). `mise run check-branch` checks the name, and the pre-push hook runs it.
- Commit messages follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) with one of these types: `feat`, `fix`, `refactor`, `perf`, `style`, `test`, `docs`, `build`, `ops`, `chore`. CI changes are `build`. No trailers such as `Co-authored-by` or `Signed-off-by`.
- The hooks from `mise run setup` format staged files on commit and run `mise run prepush` before a push. CI runs `mise run ci`.
- Every change reaches `main` through a pull request. Its title is a Conventional Commit header, because the pull request is squash-merged with the title as the commit message. Link the issue it closes.
- I review each pull request before it merges. List in its description the review findings you applied and the ones you dropped, with a reason for each.
- Tests follow AGENTS.md rule 17: test data comes from `make` in `tests/helpers/factory.ts`, test doubles from `fake` in `tests/helpers/fakes.ts`, and near-duplicate cases fold into one `it.each`.

## Text in the repo

Repo text is ASCII with normal capitalization, and uses no em dash, en dash or `--` in their place (AGENTS.md rule 8). Write plain sentences in the active voice and describe what the code does.

## Build from source

These steps are for store reviewers and anyone who wants to reproduce a release. The build runs on Linux, macOS and Windows; releases are built on Ubuntu 26.04. The source archive in each release (`tag-kit-for-steam-source-<version>.zip`) holds everything the steps below need, including the lockfiles. It leaves out `docs/` apart from `docs/design/tokens.css`, which the build reads.

1. Install mise: `curl https://mise.run | sh` (see [mise's install guide](https://mise.jdx.dev/getting-started.html) for other options).
2. In the source folder, run `mise trust`, then `mise install`. This installs the exact tool versions pinned in `mise.toml` and `mise.lock`.
3. Run `mise run build`. It installs the JavaScript dependencies from `pnpm-lock.yaml` and writes the unminified bundles to `dist/` (`dist/gecko` is the Firefox add-on).

`mise run check-reproducible` builds twice and fails if any output byte differs.

## Releasing

The [release pipeline ADR](docs/adr/0005-release-pipeline.mdx) (ADR 0005) records the design. Versions are unpadded CalVer: `2026.10.21`, and `2026.10.21.1` for a recut on the same day. The `package.json` version holds the last release, and feature pull requests never edit it.

1. A pull request that changes `src/` or a runtime dependency adds a changelog fragment with `mise run change-new`.
2. The `release-train` workflow runs at 00:00 UTC or on demand. `gh workflow run release-train.yml -f dry_run=true` reports the version it would cut and opens nothing. A real run opens a batch pull request that bumps the version and writes the changelog, and the pull request merges when the checks pass. With no fragments there is no release.
3. After CI passes on the merged batch commit, the pipeline tags it. `release-nightly` builds once, checks that the build reproduces, and publishes a GitHub prerelease with the five artifacts from `mise run package`. No store is touched. Install the prerelease by hand to test it.
4. To ship, run `gh workflow run release-prod.yml --ref <tag> -f tag=<tag>`. It promotes the prerelease artifacts without a rebuild. The Chrome Web Store and AMO jobs each wait for a reviewer's approval. The last job marks the release as latest, which updates userscript installs.

A recut after a store rejection needs a new `.N` version, because AMO never reuses a version number.
