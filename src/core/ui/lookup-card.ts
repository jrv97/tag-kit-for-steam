import { countVerdicts, isUnanswered, removeVerdicts } from "../cache/maintenance";
import { UNKNOWN_TTL_MS } from "../cache/ttl";
import { intlLocale } from "../i18n/intl";
import { DAY_MS, HOUR_MS } from "../kinds/kind-ttl";
import { KINDS } from "../kinds/registry";
import type { Logger } from "../log";
import type { KeyValueStore, MessageCatalog } from "../ports";
import {
  actionButtons,
  type ActionCard,
  cardActions,
  cardHelp,
  createCardReport,
  createHold,
  titledCard,
} from "./card-parts";
import { createElement } from "./element";
import { failureText } from "./failure";

/** What the Lookup results card reads and clears. */
export interface LookupCardDeps {
  readonly i18n: MessageCatalog;
  /** Logs each failure the card shows, with its cause. */
  readonly logger: Pick<Logger, "error">;
  /** The store that holds the verdicts (`v1:a:*`) beside the settings and lists. */
  readonly store: KeyValueStore;
  /** Starts every id in the card, so two forms on one page never share one. */
  readonly idPrefix: string;
  /** Says a result through the form's live region. */
  readonly announce: (text: string) => void;
}

/** Names what a button of the card does. */
const ACTION_ATTRIBUTE = "data-tks-lookups";
const ACTIONS = ["clear", "recheck"] as const;
type Action = (typeof ACTIONS)[number];

/** The longest time any kind keeps an answer, which is how long a whole entry can last. */
function longestTtl(): number {
  return Math.max(...KINDS.flatMap(({ ttl }) => [ttl.disclosed, ttl.notDisclosed]));
}

/**
 * The Lookup results card: how many games have stored verdicts, a button that clears them all
 * and one that clears only those Steam gave no answer for. Both run at once, with no check, and
 * touch nothing but the verdict keys.
 */
export function createLookupCard(doc: Document, deps: LookupCardDeps): ActionCard {
  const { i18n, store, idPrefix } = deps;
  const numbers = new Intl.NumberFormat(intlLocale(i18n.locale));

  const { button, actionOf } = actionButtons(doc, i18n, ACTION_ATTRIBUTE, ACTIONS);

  const { section } = titledCard(doc, i18n.t("options_section_lookups"), `${idPrefix}lookups`);
  const count = createElement(doc, "p", "tks-card-help");
  const { nodes, report } = createCardReport(doc, deps.announce);
  section.append(
    cardHelp(
      doc,
      i18n.t("options_lookups_help", {
        days: numbers.format(Math.round(longestTtl() / DAY_MS)),
        hours: numbers.format(Math.round(UNKNOWN_TTL_MS / HOUR_MS)),
      }),
    ),
    count,
    cardActions(doc, [
      button("clear", "options_lookups_clear", "brush-cleaning"),
      button("recheck", "options_lookups_recheck", "refresh-cw"),
    ]),
    ...nodes,
  );

  /** Reads the count again; a failed read logs its cause and resolves to the error's text. */
  async function recount(): Promise<string | undefined> {
    try {
      const { games, unanswered } = await countVerdicts(store);
      count.textContent = games === 0
        ? i18n.t("options_lookups_empty")
        : i18n.plural("options_lookups_count", games, { unanswered: numbers.format(unanswered) });
      return undefined;
    } catch (problem: unknown) {
      count.textContent = "";
      return failureText(deps, "error_lookups_read", {}, problem);
    }
  }

  // The buttons stay enabled; a click while a clear runs does nothing
  const hold = createHold(deps, []);

  async function run(action: Action): Promise<void> {
    const failure = await hold.run("error_lookups_clear", async () => {
      const removed = await removeVerdicts(store, action === "clear" ? undefined : isUnanswered);
      const unread = await recount();
      report(
        i18n.plural(
          action === "clear" ? "notice_lookups_cleared" : "notice_lookups_rechecked",
          removed,
        ),
        unread,
      );
    });
    if (failure !== undefined) {
      report(undefined, failure);
    }
  }

  function handle(target: EventTarget | null): boolean {
    const action = actionOf(target);
    if (action !== undefined && !hold.busy()) {
      void run(action);
    }
    return action !== undefined;
  }

  void recount().then((failure) => {
    if (failure !== undefined) {
      report(undefined, failure);
    }
  });

  return { section, handle };
}
