import { type Sample, SAMPLE_FILE_NAME } from "../backup/sample";
import type { BareMessageKey } from "../i18n/t";
import type { Logger } from "../log";
import type { FileTransfer, MessageCatalog } from "../ports";
import {
  applyPatch,
  encodeSettings,
  parseSettings,
  type Settings,
  type SettingsPatch,
  tagsPatch,
} from "../settings/settings";
import type { StoredSettings } from "../settings/settings-source";
import {
  actionButtons,
  type ActionCard,
  cardActions,
  cardHelp,
  createCardReport,
  createConfirmBox,
  createHold,
  titledCard,
} from "./card-parts";

/** What the Sample settings card needs: the file this build ships, and where to write it. */
export interface SampleCardDeps {
  readonly i18n: MessageCatalog;
  /** Logs each failure the card shows, with its cause. */
  readonly logger: Pick<Logger, "error">;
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

/** The Sample settings card, which also hears each change of the stored settings. */
export interface SampleCard extends ActionCard {
  /** Takes Undo away once the stored tags or tag order are no longer the sample's. */
  readonly settingsChanged: (settings: Settings) => void;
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

/** Whether `settings` already hold what `patch` sets, so applying it would store the same value. */
function holds(settings: Settings, patch: SettingsPatch): boolean {
  const stored = (each: Settings): string => JSON.stringify(encodeSettings(each));
  return stored(applyPatch(settings, patch)) === stored(settings);
}

/**
 * The Sample settings card: download the sample to look at, or apply its tags and tag order after
 * a check that lists what changes. An apply remembers the tags it replaced while the page stays
 * open, and Undo writes them back until the stored tags change in any other way.
 */
export function createSampleCard(doc: Document, deps: SampleCardDeps): SampleCard {
  const { i18n, idPrefix } = deps;
  const sampleTags = tagsPatch(deps.sample.contents.settings);

  const { button, actionOf } = actionButtons(doc, i18n, ACTION_ATTRIBUTE, ACTIONS);
  const download = button("download", "options_sample_download", "file-down");
  const opener = button("apply", "options_sample_apply", "file-up");
  const confirm = button("confirm", "options_sample_apply_confirm");
  const cancel = button("cancel", "options_backup_cancel");
  const undo = button("undo", "options_sample_undo", "undo-2");
  const undoRow = cardActions(doc, [undo]);
  undoRow.hidden = true;
  const check = createConfirmBox(doc, { id: `${idPrefix}sample-apply`, confirm, cancel });
  const { section } = titledCard(doc, i18n.t("options_section_sample"), `${idPrefix}sample`);
  const { nodes, report } = createCardReport(doc, deps.announce);
  section.append(
    cardHelp(doc, i18n.t("options_sample_help")),
    cardActions(doc, [download, opener]),
    check.node,
    ...nodes,
    undoRow,
  );

  /** The tags and the tag order from before the first apply, until Undo writes them back. */
  let previous: SettingsPatch | undefined;
  const hold = createHold(deps, [download, opener, confirm, cancel, undo]);

  /** Forgets the tags from before the apply and takes Undo away. */
  function forget(): void {
    previous = undefined;
    undoRow.hidden = true;
  }

  function save(): void {
    deps.files.save(SAMPLE_FILE_NAME, deps.sample.text);
    report(i18n.t("notice_sample_downloaded"));
  }

  async function apply(): Promise<void> {
    const failure = await hold.run("error_sample_apply", async () => {
      const before = tagsPatch(parseSettings(await deps.settings.read()));
      await deps.settings.patch(sampleTags);
      // A second apply keeps what the first replaced, so Undo still goes back to the person's own
      previous ??= before;
    });
    if (failure !== undefined) {
      // The check stays open, so the person can try again
      report(undefined, failure);
      confirm.focus();
      return;
    }
    undoRow.hidden = false;
    check.close();
    report(i18n.t("notice_sample_applied"));
    undo.focus();
  }

  async function putBack(patch: SettingsPatch): Promise<void> {
    const failure = await hold.run("error_sample_undo", () => deps.settings.patch(patch));
    if (failure !== undefined) {
      report(undefined, failure);
      undo.focus();
      return;
    }
    forget();
    report(i18n.t("notice_sample_undone"));
    opener.focus();
  }

  function settingsChanged(settings: Settings): void {
    // The card's own apply leaves the sample's tags, so Undo stays for it
    if (previous === undefined || holds(settings, sampleTags)) {
      return;
    }
    forget();
    report(undefined);
  }

  function handle(target: EventTarget | null): boolean {
    const action = actionOf(target);
    if (action !== undefined && hold.busy()) {
      return true;
    }
    switch (action) {
      case undefined:
        return false;
      case "download":
        save();
        break;
      case "apply":
        report(undefined);
        check.open(i18n.t("options_sample_apply_title"), APPLY_LINES.map((key) => i18n.t(key)));
        break;
      case "confirm":
        void apply();
        break;
      case "cancel":
        check.close();
        report(undefined);
        opener.focus();
        break;
      case "undo":
        if (previous !== undefined) {
          void putBack(previous);
        }
    }
    return true;
  }

  return { section, handle, settingsChanged };
}
