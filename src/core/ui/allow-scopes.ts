import { CREATOR_ROLES, type CreatorKey, type CreatorRole, toCreatorKey } from "../creator";
import type { BareMessageKey } from "../i18n/t";
import type { IgnoreLists } from "../ignored";
import { KIND_BY_ID } from "../kinds/registry";
import type { MessageCatalog } from "../ports";
import { ALLOW_ALL, type AllowScope, parseGameKey } from "../settings/allow-data";
import type { AppId } from "../types";
import {
  type AllowSource,
  type AllowSpec,
  createAllowSource,
  LIST_ATTRIBUTE,
  RESTORE_ATTRIBUTE,
  SCOPE_ATTRIBUTE,
} from "./allow-view";
import { titledCard } from "./card-parts";
import { elementFactory, quietButton } from "./element";
import { GENERAL_TAB } from "./tab-id";

const STORE_APP_URL = "https://store.steampowered.com/app/";

interface AllowScopesDeps {
  readonly doc: Document;
  readonly i18n: MessageCatalog;
  readonly dates: Intl.DateTimeFormat;
  /** Starts every id, so two forms on one page never share one. */
  readonly prefix: string;
  /** The games, developers and publishers the user ignored. */
  readonly lists: IgnoreLists;
  /** Says an item that is no longer ignored through the form's live region. */
  readonly announce: (text: string) => void;
}

/** The card of what is ignored in one scope: all tags in General, one tag in its own tab. */
export interface ScopeCard {
  readonly of: AllowScope;
  readonly section: HTMLElement;
  readonly title: HTMLElement;
  readonly body: HTMLElement;
}

/** The ignored games, developers and publishers: each list read once, drawn in every scope. */
export interface AllowScopes {
  /** The games list, which the Reset card empties with the creators' lists. */
  readonly games: AllowSource;
  readonly creators: readonly AllowSource[];
  /** A new card of what is ignored in a scope, which each refresh draws. */
  card(of: AllowScope, title: BareMessageKey): ScopeCard;
  /** Reads each list once, then draws every card from what was read. */
  refresh(): Promise<void>;
  /** Stops ignoring an item; focus moves to the next item in the card, else to its title. */
  restore(button: HTMLElement): Promise<void>;
}

export function createAllowScopes(deps: AllowScopesDeps): AllowScopes {
  const { doc, i18n, prefix, lists } = deps;
  const element = elementFactory(doc);
  const cards: ScopeCard[] = [];

  /** The name of a scope: Steam's line for a tag, or all tags. */
  function scopeName(of: AllowScope): string {
    return of === ALLOW_ALL
      ? i18n.t("options_allow_scope_all")
      : i18n.t(KIND_BY_ID[of].messages.heading);
  }

  /** The spec of the developers or the publishers list. */
  function creatorSpec(role: CreatorRole): AllowSpec<CreatorKey> {
    const developer = role === "developer";
    const roleName = i18n.t(developer ? "banner_role_developer" : "banner_role_publisher");
    return {
      id: `allow-${role}s`,
      list: lists.creators[role],
      parseKey: toCreatorKey,
      title: developer ? "options_section_allow_developers" : "options_section_allow_publishers",
      saveError: "error_creator_list_save",
      loadError: "error_creator_list_load",
      nameOf: (_key, entry) => element("span", "tks-allow-name", entry.name),
      restored: (name, of) =>
        of === ALLOW_ALL
          ? i18n.t("notice_creator_restored", { name, role: roleName })
          : i18n.t("notice_creator_restored_kind", {
            name,
            role: roleName,
            heading: scopeName(of),
          }),
    };
  }

  const context = { doc, i18n, dates: deps.dates, prefix, scopeName };
  const gameSpec: AllowSpec<AppId> = {
    id: "allow",
    list: lists.games,
    parseKey: parseGameKey,
    title: "options_section_allow",
    saveError: "error_allow_list_save",
    loadError: "error_allow_list_load",
    nameOf: (key, entry) => {
      const name = element("a", "tks-allow-name", entry.name);
      name.href = `${STORE_APP_URL}${String(key)}/`;
      return name;
    },
    restored: (_name, of) =>
      of === ALLOW_ALL
        ? i18n.t("notice_marking_restored")
        : i18n.t("notice_marking_restored_kind", { heading: scopeName(of) }),
  };
  const games = createAllowSource(gameSpec, context);
  const creators = CREATOR_ROLES.map((role) => createAllowSource(creatorSpec(role), context));
  const sources: readonly AllowSource[] = [games, ...creators];

  /** One list in a scope: its items, or that it could not be read; nothing when it is empty. */
  function listBlock(source: AllowSource, of: AllowScope): HTMLElement | undefined {
    const caption = i18n.t(source.title);
    if (!source.failed()) {
      return source.group(of, caption, "h4");
    }
    const block = element("div", "tks-allow-group");
    block.append(element("h4", "tks-allow-scope", caption), source.loadError());
    return block;
  }

  /** The note in a tag's card on what all tags ignore, with the way to it in General. */
  function allNote(): HTMLElement | undefined {
    const count = sources.reduce((sum, source) => sum + source.count(ALLOW_ALL), 0);
    if (count === 0) {
      return undefined;
    }
    const note = element("p", "tks-allow-note", i18n.plural("options_allow_all_note", count));
    // A button, not a hash link: in the userscript dialog a hash would change the store's URL
    const show = quietButton(doc, i18n.t("options_allow_all_show"));
    show.setAttribute("data-tks-tab", GENERAL_TAB);
    note.append(" ", show);
    return note;
  }

  /** Draws a scope's card from the last reads: each list that holds items, or the empty state. */
  function renderScope({ of, body }: ScopeCard): void {
    const blocks = sources.flatMap((source) => listBlock(source, of) ?? []);
    const shown: HTMLElement[] = blocks.length === 0
      ? [
        element(
          "p",
          "tks-empty",
          i18n.t(of === ALLOW_ALL ? "options_allow_empty" : "options_allow_empty_kind"),
        ),
      ]
      : blocks;
    const note = of === ALLOW_ALL ? undefined : allNote();
    body.replaceChildren(...shown, ...(note === undefined ? [] : [note]));
  }

  function renderScopes(): void {
    cards.forEach(renderScope);
  }

  /** The button that stops ignoring an item, once the card is drawn again. */
  function stopButton(body: HTMLElement, list: string | null, key: string | null) {
    return [...body.querySelectorAll<HTMLElement>(`[${RESTORE_ATTRIBUTE}]`)].find((button) =>
      button.getAttribute(LIST_ATTRIBUTE) === list && button.getAttribute(RESTORE_ATTRIBUTE) === key
    );
  }

  return {
    games,
    creators,
    card(of, title) {
      const { section, heading } = titledCard(doc, i18n.t(title), `${prefix}allow-${of}`);
      const body = element("div");
      section.append(body);
      const made = { of, section, title: heading, body };
      cards.push(made);
      return made;
    },
    async refresh() {
      if (cards.length === 0) {
        return;
      }
      await Promise.all(sources.map((source) => source.refresh()));
      renderScopes();
    },
    async restore(button) {
      const source = sources.find((each) => each.id === button.getAttribute(LIST_ATTRIBUTE));
      const of = button.getAttribute(SCOPE_ATTRIBUTE);
      const owner = cards.find((each) => each.of === of);
      if (source === undefined || owner === undefined) {
        return;
      }
      const buttons = [...owner.body.querySelectorAll<HTMLElement>(`[${RESTORE_ATTRIBUTE}]`)];
      const at = buttons.indexOf(button);
      const neighbor = buttons[at + 1] ?? buttons[at - 1];
      const spoken = await source.restore(button);
      if (spoken === undefined) {
        return;
      }
      await source.refresh();
      renderScopes();
      const next = neighbor === undefined ? undefined : stopButton(
        owner.body,
        neighbor.getAttribute(LIST_ATTRIBUTE),
        neighbor.getAttribute(RESTORE_ATTRIBUTE),
      );
      (next ?? owner.title).focus();
      deps.announce(spoken);
    },
  };
}
