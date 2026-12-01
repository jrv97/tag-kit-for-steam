import type { KindId } from "../kinds/id";
import type { TagKind } from "../kinds/kind";
import type { ChipWords } from "../kinds/kind-settings";
import type { AnyDisclosed, KindVerdicts } from "../kinds/verdicts";
import type { MessageCatalog } from "../ports";
import { ALLOW_ALL, type AllowScope } from "../settings/allow-data";
import {
  type Banner,
  type BannerActions,
  type BannerCreator,
  type BannerOptions,
  type BannerView,
  createBanner,
  type CreatorNote,
  placeBanner,
} from "./banner";
import type { CardTriggers } from "./hover-card";
import { createTagSection } from "./tag-section";

/** What the app page shows for its own game. */
export interface AppPageView {
  readonly verdicts: KindVerdicts;
  /** Per scope: the game itself is on the ignore list there. */
  readonly ignored: Readonly<Record<AllowScope, boolean>>;
  /**
   * Per kind: nothing shows for the kind, because the game, or the base game of a DLC, is ignored
   * for it or for all kinds (`isIgnored`). It includes `ignored`; a kind only the base game
   * silences gets no banner entry and no note, since undoing it belongs on the other game's page.
   */
  readonly suppressed: Readonly<Record<KindId, boolean>>;
  /** The game's developers and publishers, a row per name and role, and where each is ignored. */
  readonly creators: readonly BannerCreator[];
  /** Per kind: its badge switch is on, which the tag section follows. */
  readonly badge: Readonly<Record<KindId, boolean>>;
  /**
   * Per kind: its entry may show in the banner (the kind is enabled and its banner setting is on).
   * Each kind's badge switch is a root attribute (`applyKindSettings`).
   */
  readonly banner: Readonly<Record<KindId, boolean>>;
  /** The kinds in the person's tag order, which the banner and the tag section follow. */
  readonly order: readonly TagKind[];
  /** The person's chip text, a new object only when a text changed. */
  readonly words: ChipWords;
}

/** The game's own page: the banner above the purchase box and the tag section. */
export interface AppPageUi {
  /** Idempotent: an unchanged view changes nothing; a node a store re-render dropped returns. */
  render(view: AppPageView): void;
  /** Takes the banner and the tag section off the page; a later render draws them again. */
  clear(): void;
}

export interface AppPageOptions extends BannerOptions {
  /** Opens on the tag section's chips; without one they show no notes. */
  readonly card?: CardTriggers;
}

/**
 * What the banner shows: an entry for each disclosed kind the settings allow that nothing
 * ignores, the scopes the game is ignored in among those kinds and all kinds, and a note for each
 * developer or publisher ignored for a kind the banner lists, or for all kinds. A kind only the
 * base game of a DLC is ignored for shows nothing, in the ignore menu either. Undefined when there
 * is nothing.
 */
function bannerView(view: AppPageView): BannerView | undefined {
  const creatorScopes = view.creators.flatMap((row) => row.ignored.map(({ scope }) => scope));
  /** Ignored on this page: for the game itself or one of its creators. */
  const covered = (kind: KindId) =>
    view.ignored[ALLOW_ALL] || view.ignored[kind] || creatorScopes.includes(ALLOW_ALL)
    || creatorScopes.includes(kind);
  /** Silenced only through the base game: undoing it belongs on the base game's page. */
  const throughBase = (kind: KindId) => view.suppressed[kind] && !covered(kind);
  const shown: AnyDisclosed[] = [];
  const listed: KindId[] = [];
  for (const kind of view.order) {
    const verdict = view.verdicts[kind.id];
    if (verdict.state !== "disclosed" || !view.banner[kind.id] || throughBase(kind.id)) {
      continue;
    }
    listed.push(kind.id);
    if (!view.suppressed[kind.id]) {
      shown.push(verdict);
    }
  }
  const scopes: readonly AllowScope[] = listed.length === 0 ? [] : [ALLOW_ALL, ...listed];
  const ignored = scopes.filter((scope) => view.ignored[scope]);
  const creatorNotes: CreatorNote[] = view.creators.flatMap((row) =>
    row.ignored
      .filter(({ scope }) => scopes.includes(scope))
      .map(({ scope, key }) => ({ role: row.role, creator: row.creator, key, scope }))
  );
  return shown.length + ignored.length + creatorNotes.length === 0
    ? undefined
    : { shown, listed, ignored, creators: view.creators, creatorNotes, words: view.words };
}

/**
 * The verdicts the tag section shows, in the tag order: each disclosed kind with its badge on
 * that is not ignored for the game or, for a DLC, for its base game.
 */
function tagVerdicts(view: AppPageView): readonly AnyDisclosed[] {
  const shown: AnyDisclosed[] = [];
  for (const kind of view.order) {
    const verdict = view.verdicts[kind.id];
    if (verdict.state === "disclosed" && view.badge[kind.id] && !view.suppressed[kind.id]) {
      shown.push(verdict);
    }
  }
  return shown;
}

/**
 * Renders the app page per components.mdx ("What renders for each state"): the banner, and the
 * tag section under the store's user-defined tags with one chip for each shown kind.
 */
export function createAppPageUi(
  doc: Document,
  i18n: MessageCatalog,
  actions: BannerActions,
  options: AppPageOptions = {},
): AppPageUi {
  let banner: Banner | undefined;
  const section = createTagSection(doc, i18n, options.card);

  function renderBanner(shown: BannerView | undefined): void {
    if (shown === undefined) {
      banner?.detach();
      return;
    }
    banner ??= createBanner(doc, i18n, actions, options);
    banner.show(shown);
    placeBanner(doc, banner.host);
  }

  return {
    render(view) {
      renderBanner(bannerView(view));
      section.render(tagVerdicts(view), view.words);
    },
    clear() {
      banner?.detach();
      section.render([]);
    },
  };
}
