import { type Sample, SAMPLE_FILE_NAME } from "../backup/sample";
import type { BareMessageKey } from "../i18n/t";
import type { FileTransfer, MessageCatalog } from "../ports";
import { parseSettings, type SettingsPatch, tagsPatch } from "../settings/settings";
import type { StoredSettings } from "../settings/settings-source";
import {
  actionButtons,
  type ActionCard,
  cardActions,
  cardHelp,
  createCardReport,
  createConfirmBox,
  titledCard,
} from "./card-parts";

/** What the Sample settings card needs: the file this build ships, and where to write it. */
export interface SampleCardDeps {
  readonly i18n: MessageCatalog;
  readonly settings: StoredSettings;
  /** The sample this build carries, already read as a backup. */
  readonly sample: Sample;
  /** The browser's download, for the copy a person looks at before applying anything. */
  readonly files: FileTransfer;
  /** Starts every id in the card, so two forms on one page never share one. */
  readonly idPrefix: string;
  /** Says a result through the form's live region. */
  readonly announce: (text: string) => void;
}

/** Names what a button of the card does. */
const ACTION_ATTRIBUTE = "data-tks-sample";
const ACTIONS = ["download", "apply", "confirm", "cancel", "undo"] as const;

/** What the check lists; the last line is the Reset card's, which keeps the same things. */
const APPLY_LINES = [
  "options_sample_apply_tags",
  "options_sample_apply_words",
  "options_sample_apply_order",
  "options_reset_settings_keep",
] as const satisfies readonly BareMessageKey[];

/**
 * The Sample settings card: download the sample to look at, or apply its tags and tag order after
 * a check that lists what changes. An apply remembers the tags it replaced while the page stays
 * open, and Undo writes them back; nothing else is stored.
 */
export function createSampleCard(doc: Document, deps: SampleCardDeps): ActionCard {
  const { i18n, idPrefix } = deps;

  const { button, actionOf } = actionButtons(doc, i18n, ACTION_ATTRIBUTE, ACTIONS);
  const download = button("download", "options_sample_download", "file-down");
  const opener = button("apply", "options_sample_apply", "lightbulb");
  const confirm = button("confirm", "options_sample_apply_confirm");
  const undo = button("undo", "options_sample_undo", "undo-2");
  undo.hidden = true;
  const check = createConfirmBox(doc, {
    id: `${idPrefix}sample-apply`,
    confirm,
    cancel: button("cancel", "options_backup_cancel"),
  });
  const { section } = titledCard(doc, i18n.t("options_section_sample"), `${idPrefix}sample`);
  const { nodes, report } = createCardReport(doc, deps.announce);
  section.append(
    cardHelp(doc, i18n.t("options_sample_help")),
    cardActions(doc, [download, opener]),
    check.node,
    ...nodes,
    cardActions(doc, [undo]),
  );

  /** The tags and the tag order from before the last apply, until Undo writes them back. */
  let previous: SettingsPatch | undefined;
  /** Whether a write is running; the card then takes no action. */
  let busy = false;

  /** Disables every button while a write runs, so no second one starts under it. */
  function hold(on: boolean): void {
    busy = on;
    for (const each of [download, opener, confirm, undo]) {
      each.disabled = on;
    }
  }

  function save(): void {
    deps.files.save(SAMPLE_FILE_NAME, deps.sample.text);
    report(i18n.t("notice_sample_downloaded"));
  }

  /** The stored tags and tag order as a patch, or undefined when the settings cannot be read. */
  function stored(): Promise<SettingsPatch | undefined> {
    return deps.settings.read().then((value) => tagsPatch(parseSettings(value)), () => undefined);
  }

  function write(patch: SettingsPatch): Promise<boolean> {
    return deps.settings.patch(patch).then(() => true, () => false);
  }

  async function apply(): Promise<void> {
    hold(true);
    const before = await stored();
    const done = before !== undefined && await write(tagsPatch(deps.sample.contents.settings));
    hold(false);
    if (!done) {
      // The check stays open, so the person can try again
      report(undefined, i18n.t("error_sample_apply"));
      return;
    }
    previous = before;
    undo.hidden = false;
    check.close();
    report(i18n.t("notice_sample_applied"));
    undo.focus();
  }

  async function putBack(patch: SettingsPatch): Promise<void> {
    hold(true);
    const done = await write(patch);
    hold(false);
    if (!done) {
      report(undefined, i18n.t("error_sample_undo"));
      return;
    }
    previous = undefined;
    undo.hidden = true;
    report(i18n.t("notice_sample_undone"));
    opener.focus();
  }

  function handle(target: EventTarget | null): boolean {
    const action = actionOf(target);
    if (action !== undefined && busy) {
      return true;
    }
    switch (action) {
      case undefined:
        return false;
      case "download":
        save();
        break;
      case "apply":
        check.open(i18n.t("options_sample_apply_title"), APPLY_LINES.map((key) => i18n.t(key)));
        break;
      case "confirm":
        void apply();
        break;
      case "cancel":
        check.close();
        opener.focus();
        break;
      case "undo":
        if (previous !== undefined) {
          void putBack(previous);
        }
    }
    return true;
  }

  return { section, handle };
}
