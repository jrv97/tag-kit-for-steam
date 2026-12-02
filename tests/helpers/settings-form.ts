import type { BareMessageKey } from "../../src/core/i18n/t";
import { createIgnoreLists } from "../../src/core/ignored";
import type { KindId } from "../../src/core/kinds/id";
import { KIND_BY_ID } from "../../src/core/kinds/registry";
import { createSettingsSource } from "../../src/core/settings/settings-source";
import {
  mountSettingsForm,
  type SettingsForm,
  type SettingsFormDeps,
} from "../../src/core/ui/settings-form";
import type { TabId } from "../../src/core/ui/tab-id";
import { createUiState } from "../../src/core/ui/ui-state";
import { make } from "./factory";
import { fake } from "./fakes";
import { found } from "./found";
import { englishI18n } from "./i18n";
import { nextTask } from "./tasks";

/** The deps of a full options page over stores of its own; `overrides` replaces any of them. */
function formDeps(overrides: Partial<SettingsFormDeps> = {}): SettingsFormDeps {
  return {
    i18n: englishI18n(),
    logger: fake.logger().logger,
    settings: createSettingsSource(fake.store()),
    lists: createIgnoreLists(fake.store(), fake.clock(make.time())),
    uiState: createUiState(fake.store()),
    context: "page",
    layout: "tabs",
    locales: ["en"],
    ...overrides,
  };
}

/** What a test reads from a mounted form: its root, its tabs and panels, by id. */
export interface MountedForm {
  readonly root: HTMLElement;
  readonly form: SettingsForm;
  /** The tab button of a tab. */
  readonly tab: (id: TabId) => HTMLElement;
  /** The panel a tab controls. */
  readonly panel: (id: TabId) => HTMLElement;
  /** The tabs in the order they show. */
  readonly tabIds: () => readonly string[];
}

/** Mounts a form into a new element in the document. */
export async function mountForm(overrides: Partial<SettingsFormDeps> = {}): Promise<MountedForm> {
  const root = document.createElement("main");
  document.body.append(root);
  const form = await mountSettingsForm(root, formDeps(overrides));
  const tab = (id: TabId): HTMLElement =>
    found(root.querySelector<HTMLElement>(`[role=tab][data-tks-tab="${id}"]`), id);
  return {
    root,
    form,
    tab,
    panel: (id) =>
      found(
        root.querySelector<HTMLElement>(`#${tab(id).getAttribute("aria-controls") ?? "x"}`),
        id,
      ),
    tabIds: () =>
      [...root.querySelectorAll("[role=tab]")].map((each) =>
        each.getAttribute("data-tks-tab") ?? ""
      ),
  };
}

/** Steam's line for a kind, which titles its settings. */
export function headingOf(id: KindId): string {
  return englishI18n().t(KIND_BY_ID[id].messages.heading);
}

/** One card of a mounted form, read and clicked as a person would. */
export interface FormCard {
  /** The card, which its title names. */
  readonly card: () => Element;
  /** A button of the card by its text; another card may carry the same word, such as Cancel. */
  readonly button: (key: BareMessageKey) => HTMLButtonElement;
  /** Clicks a button of the card, then lets what the click started settle. */
  readonly click: (key: BareMessageKey) => Promise<void>;
  /** The texts of the card's nodes that `selector` matches and no hidden parent holds. */
  readonly shown: (selector: string) => readonly string[];
}

/** Opens the tab that holds a card, as a person would, and finds the card by its title's id. */
export function openCard({ root, form }: MountedForm, tab: TabId, title: string): FormCard {
  const i18n = englishI18n();
  form.selectTab(tab);
  const card = (): Element => found(root.querySelector(`[aria-labelledby$="-${title}"]`), title);
  const button = (key: BareMessageKey): HTMLButtonElement =>
    found(
      [...card().querySelectorAll("button")].find((each) => each.textContent === i18n.t(key)),
      key,
    );
  return {
    card,
    button,
    click: async (key) => {
      button(key).click();
      await nextTask();
    },
    shown: (selector) =>
      [...card().querySelectorAll(selector)]
        .filter((node) => node.closest("[hidden]") === null)
        .map((node) => node.textContent),
  };
}
