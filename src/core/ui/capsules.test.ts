import { describe, expect, it, vi } from "vitest";
import { setBody } from "../../../tests/helpers/dom";
import { make } from "../../../tests/helpers/factory";
import type { HeldDetector } from "../../../tests/helpers/fake-detector";
import { fake } from "../../../tests/helpers/fakes";
import { pageTransition } from "../../../tests/helpers/surfaces";
import { nextTask } from "../../../tests/helpers/tasks";
import { createGetItemsDetector, DEFAULT_BATCH_LIMITS } from "../detect/getitems";
import { MAX_RETRIES } from "../detect/retry";
import { framePhases } from "../dom";
import { isIgnored } from "../ignored";
import type { AiVerdict } from "../kinds/ai";
import { KIND_IDS, type KindId } from "../kinds/id";
import { type KindVerdicts, type Relations, UNKNOWN_KINDS } from "../kinds/verdicts";
import type { Detector } from "../ports";
import { createLoadProgress } from "../progress";
import { GENERIC, type Placement, type RowPlacement, STORE_LABEL_BOX } from "../scan/placements";
import type { CapsuleHost } from "../scan/renderer";
import type { AppId } from "../types";
import { type CapsuleUi, createCapsuleUi, type Resized, type SizeWatch } from "./capsules";
import type { HostView } from "./host";

const ROW: RowPlacement = {
  id: "row",
  host: "*",
  hideable: false,
  maxChips: 3,
  badge: "full",
  slot: "after",
  anchor: (host) => host.firstElementChild ?? undefined,
};

const NO_SIZE = make.box("none");
const SMALL = make.box("small");
const TEXT_TIER = make.box("textTier");

interface SetupOptions {
  readonly allowed?: ReadonlySet<AppId>;
  /** Verdicts of kinds other than the AI kind, for every app. */
  readonly others?: Partial<KindVerdicts>;
  /** Kinds whose badges are off in the settings. */
  readonly unbadged?: ReadonlySet<KindId>;
  /** What decides whether a game is ignored; the set of `allowed` IDs by default. */
  readonly isAllowed?: (id: AppId, kind: KindId, related: Relations) => boolean;
}

function setup(
  verdicts: ReadonlyMap<AppId, AiVerdict>,
  {
    allowed = new Set(),
    others = {},
    unbadged = new Set(),
    isAllowed = (id) => allowed.has(id),
  }: SetupOptions = {},
) {
  const detect = fake.spy((ids: readonly AppId[]) =>
    Promise.resolve(
      new Map(ids.flatMap((id) => {
        const verdict = verdicts.get(id);
        return verdict === undefined
          ? []
          : [[id, { ...make.verdicts({ ai: verdict }), ...others }] as const];
      })),
    )
  );
  const detector: Detector = { detect };
  const views: HostView[] = [];
  const frames: (() => void)[] = [];
  const watched = new Set<Element>();
  let disconnects = 0;
  let reportSized: (resized: readonly Resized[]) => void = () => undefined;
  const ui = createCapsuleUi({
    document,
    detector,
    renderers: [{
      render: (view) =>
        views.push({ ...view, allowed: { ...view.allowed }, badged: { ...view.badged } }),
    }],
    isAllowed,
    isBadged: (kind) => !unbadged.has(kind),
    frame: framePhases((callback) => frames.push(callback)),
    logger: fake.logger().logger,
    watchSize: (onSized): SizeWatch => {
      reportSized = onSized;
      return {
        observe: (element) => watched.add(element),
        unobserve: (e) => watched.delete(e),
        disconnect: () => {
          disconnects += 1;
          watched.clear();
        },
      };
    },
  });
  const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
    for (const callback of frames.splice(0)) {
      callback();
    }
  };
  /** Reports a new box for `element`, as the size watch does. */
  const sized = (element: Element, box: DOMRect) => {
    reportSized([{ element, width: box.width }]);
  };
  return { ui, detect, views, flush, watched, sized, disconnects: () => disconnects };
}

function host(id: AppId, placement: Placement = ROW): CapsuleHost {
  setBody(
    `<div data-tks-appid="${String(id)}"><span class="line"></span><div class="art"></div></div>`,
  );
  const element = document.querySelector("[data-tks-appid]");
  const anchor = placement.anchor(element ?? document.body);
  if (element === null || anchor === undefined) {
    throw new TypeError();
  }
  return { element, appId: id, placement, anchor };
}

/** The view the renderers drew at `index`, counted from the end when negative. */
function viewAt(views: readonly HostView[], index: number): HostView {
  const view = views.at(index);
  if (view === undefined) {
    throw new RangeError(String(index));
  }
  return view;
}

/** Gives `element` the box `rect`, for its layout size and its place in the viewport. */
function measure(element: Element, rect: DOMRect): void {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(rect);
  Object.defineProperties(element, {
    offsetWidth: { configurable: true, get: () => Math.round(rect.width) },
    offsetHeight: { configurable: true, get: () => Math.round(rect.height) },
  });
}

/** A host whose image box measures `size`, for compact badges, and a way to resize that box. */
function imageHost(id: AppId, size: DOMRect) {
  const found = host(id, {
    ...GENERIC,
    anchor: (element) => element.querySelector(".art") ?? undefined,
  });
  measure(found.anchor, size);
  return {
    found,
    resize: (rect: DOMRect) => {
      measure(found.anchor, rect);
    },
  };
}

/** Where store words go: in the host element or in the image box. */
type Where = "host" | "anchor";

/**
 * Puts `wrapper` at the end of `where` and writes `words` in each innermost element it adds, or in
 * `where` itself with no wrapper. Each element spans the image as a block does; its words take the
 * next box of `rects`. Returns the text nodes.
 */
function wordsIn(
  found: CapsuleHost,
  where: Where,
  wrapper: string,
  words: string,
  rects: readonly DOMRect[],
): Text[] {
  const parent = where === "host" ? found.element : found.anchor;
  const before = parent.children.length;
  parent.insertAdjacentHTML("beforeend", wrapper);
  const added = [...parent.children].slice(before)
    .flatMap((top) => [top, ...top.querySelectorAll("*")])
    .filter((element) => element.childElementCount === 0);
  return (added.length > 0 ? added : [parent]).map((slot, index) => {
    const rect = rects.at(index);
    if (rect === undefined) {
      throw new RangeError(String(index));
    }
    const text = document.createTextNode(words);
    slot.append(text);
    measure(slot, TEXT_TIER);
    fake.wordBox(text, rect);
    return text;
  });
}

/** Puts a store deal label with the box `rect` in the host, and a way to resize it. */
function labelOn(found: CapsuleHost, rect: DOMRect) {
  const [words] = wordsIn(found, "host", make.page.storeLabel, make.text.note(), [rect]);
  const labels = found.element.querySelector(STORE_LABEL_BOX);
  if (labels === null || words === undefined) {
    throw new TypeError();
  }
  const resize = (next: DOMRect) => {
    measure(labels, next);
    fake.wordBox(words, next);
  };
  resize(rect);
  return { labels, resize };
}

describe("createCapsuleUi", () => {
  const AI = make.verdict.disclosed("ai");
  const PVP = make.verdict.disclosed("pvp");
  const NOT_DISCLOSED = make.verdict.notDisclosed();

  it("detects found hosts in one call and draws them with their full-badge slot", async () => {
    const id = make.appId();
    const { ui, detect, views, flush } = setup(new Map([[id, AI]]));
    const found = host(id);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(detect).toHaveBeenCalledTimes(1);
    expect(views).toHaveLength(1);
    expect(viewAt(views, 0).slot).toEqual(make.fullSlot(found.anchor));
    expect(viewAt(views, 0).hideable).toBe(false);
  });

  it.each(
    [
      ["no disclosure", NOT_DISCLOSED, {}, [], undefined],
      ["a disclosure in another kind", NOT_DISCLOSED, { pvp: PVP }, [], "full"],
      ["its only disclosure badged off", AI, {}, ["ai"], undefined],
      ["another disclosure badged on", AI, { pvp: PVP }, ["ai"], "full"],
    ] as const,
  )("gives a host with %s the slot %s", async (_name, ai, others, off, slot) => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, ai]]), { others, unbadged: new Set(off) });
    ui.render({ found: [host(id)], changed: [] });
    await flush();
    expect(viewAt(views, 0).slot?.kind).toBe(slot);
  });

  it("passes the chip allowance and the badge settings to the renderers", async () => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, AI]]), {
      unbadged: new Set<KindId>(["drm", "pvp"]),
    });
    ui.render({ found: [host(id, { ...ROW, maxChips: 2 })], changed: [] });
    await flush();
    const { maxChips, badged } = viewAt(views, 0);
    expect(maxChips).toBe(2);
    expect(KIND_IDS.filter((kind) => !badged[kind])).toEqual(["drm", "pvp"]);
  });

  it.each<readonly [string, RowPlacement, InsertPosition, boolean]>([
    ["an end slot as the anchor's last child", { ...ROW, slot: "end" }, "beforeend", false],
    ["a one-line row to fold", { ...ROW, fold: true }, "afterend", true],
  ])("draws a full badge of %s", async (_name, placement, position, fold) => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, AI]]));
    const found = host(id, placement);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(viewAt(views, 0).slot).toEqual(make.fullSlot(found.anchor, { position, fold }));
  });

  it("measures the image box for a compact badge and anchors a static box", async () => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, AI]]));
    const { found } = imageHost(id, TEXT_TIER);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(viewAt(views, 0).slot).toMatchObject({
      kind: "compact",
      size: "text",
      position: "beforeend",
      width: TEXT_TIER.width,
      reserve: 0,
    });
    expect(found.anchor.hasAttribute("data-tks-anchor")).toBe(true);
  });

  const ON_IMAGE = make.box("labelOnImage");
  const ON_IMAGE_END = make.box("labelOnImageEnd");
  const WIDE = make.box("labelWide");

  const FLAG = make.box("flagOnImage");
  const FLAG_END = make.box("flagOnImageEnd");
  const MID = make.box("textMid");
  const LABEL_REACH = Math.ceil(ON_IMAGE.right - TEXT_TIER.left);
  const LABEL_REACH_RTL = Math.ceil(TEXT_TIER.right - ON_IMAGE_END.left);
  const FLAG_REACH = Math.ceil(FLAG.right - TEXT_TIER.left);
  const FLAG_REACH_RTL = Math.ceil(TEXT_TIER.right - FLAG_END.left);
  const MID_REACH = Math.ceil(MID.right - TEXT_TIER.left);
  const { storeLabel, storeFlag, hiddenFlag, storeLayer, chipGroup } = make.page;
  const LABEL_AND_FLAG = storeLabel + storeFlag;
  const WORDS = make.text.note();
  const LOW = make.box("textLow");
  const END = make.box("textEnd");

  it.each<readonly [string, Where, string, string, readonly DOMRect[], string, number]>([
    ["a store label on the image", "host", storeLabel, WORDS, [ON_IMAGE], "ltr", LABEL_REACH],
    [
      "a label on a right-to-left image",
      "host",
      storeLabel,
      WORDS,
      [ON_IMAGE_END],
      "rtl",
      LABEL_REACH_RTL,
    ],
    ["a label below the image", "host", storeLabel, WORDS, [make.box("labelBelow")], "ltr", 0],
    ["a label beside the image", "host", storeLabel, WORDS, [make.box("labelBeside")], "ltr", 0],
    [
      "a label and a flag, the farther",
      "host",
      LABEL_AND_FLAG,
      WORDS,
      [ON_IMAGE, FLAG],
      "ltr",
      LABEL_REACH,
    ],
    [
      "a flag on a right-to-left image",
      "host",
      storeFlag,
      WORDS,
      [FLAG_END],
      "rtl",
      FLAG_REACH_RTL,
    ],
    [
      "a flag's words in a block as wide as the image",
      "host",
      storeFlag,
      WORDS,
      [FLAG],
      "ltr",
      FLAG_REACH,
    ],
    ["words over the image's lower half", "host", storeFlag, WORDS, [LOW], "ltr", 0],
    ["words across the image's middle", "host", storeFlag, WORDS, [MID], "ltr", MID_REACH],
    ["words in the image's end half", "host", storeFlag, WORDS, [END], "ltr", 0],
    ["blank text", "host", storeFlag, make.text.blank, [FLAG], "ltr", 0],
    ["words with no size", "host", storeFlag, WORDS, [NO_SIZE], "ltr", 0],
    ["words of one pixel", "host", storeFlag, WORDS, [make.box("dot")], "ltr", 0],
    ["hidden words", "host", hiddenFlag, WORDS, [FLAG], "ltr", 0],
    ["our own chip's words", "anchor", chipGroup, WORDS, [FLAG], "ltr", 0],
    ["words in a store layer of the host", "host", storeLayer, WORDS, [FLAG], "ltr", 0],
    ["words in the element around the image", "host", "", WORDS, [FLAG], "ltr", 0],
  ])("reserves for %s", async (_name, where, wrapper, words, rects, direction, reserve) => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, AI]]));
    const { found } = imageHost(id, TEXT_TIER);
    found.anchor.setAttribute("style", `direction: ${direction}`);
    wordsIn(found, where, wrapper, words, rects);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(viewAt(views, 0).slot).toMatchObject({ kind: "compact", reserve });
  });

  it.each([["shows late", NO_SIZE, ON_IMAGE], ["grows", ON_IMAGE, WIDE]])(
    "draws a compact host again when its store label %s",
    async (_name, before, after) => {
      const id = make.appId();
      const { ui, views, flush, watched, sized } = setup(new Map([[id, AI]]));
      const { found } = imageHost(id, TEXT_TIER);
      const { labels, resize } = labelOn(found, before);
      ui.render({ found: [found], changed: [] });
      await flush();
      expect([...watched]).toEqual([found.anchor, labels]);
      resize(after);
      sized(labels, after);
      await flush();
      expect(views).toHaveLength(2);
      expect(viewAt(views, 1).slot).toMatchObject({
        reserve: Math.ceil(after.right - TEXT_TIER.left),
      });
    },
  );

  it("gives a small image no slot", async () => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, AI]]));
    ui.render({ found: [imageHost(id, SMALL).found], changed: [] });
    await flush();
    expect(viewAt(views, 0).slot).toBeUndefined();
  });

  it("draws a compact host again at each new width of its image box, until it leaves", async () => {
    const id = make.appId();
    const { ui, detect, views, flush, watched, sized } = setup(new Map([[id, AI]]));
    const { found, resize } = imageHost(id, NO_SIZE);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(viewAt(views, 0).slot).toBeUndefined();
    expect([...watched]).toEqual([found.anchor]);
    resize(SMALL);
    sized(found.anchor, SMALL);
    await flush();
    expect(viewAt(views, 1).slot).toBeUndefined();
    resize(TEXT_TIER);
    sized(found.anchor, TEXT_TIER);
    await flush();
    expect(viewAt(views, 2).slot).toMatchObject({ kind: "compact", size: "text" });
    expect([...watched]).toEqual([found.anchor]);
    found.element.remove();
    sized(found.anchor, SMALL);
    await flush();
    expect(views).toHaveLength(3);
    expect(watched.size).toBe(0);
    expect(detect).toHaveBeenCalledTimes(1);
  });

  // After the box reports `next`: how many draws there are once it reports its old width again
  it.each([["the same width", TEXT_TIER, 1], ["no width, as in a hidden tab", NO_SIZE, 2]])(
    "keeps a compact host as drawn when its image box reports %s",
    async (_name, next, drawsAfterReturn) => {
      const id = make.appId();
      const { ui, views, flush, sized } = setup(new Map([[id, AI]]));
      const { found, resize } = imageHost(id, TEXT_TIER);
      ui.render({ found: [found], changed: [] });
      await flush();
      resize(next);
      sized(found.anchor, next);
      await flush();
      expect(views).toHaveLength(1);
      resize(TEXT_TIER);
      sized(found.anchor, TEXT_TIER);
      await flush();
      expect(views).toHaveLength(drawsAfterReturn);
    },
  );

  // The size watch reports a removed image that had a size, and nothing for one that had none
  it.each([
    [
      "had a size, once the image reports its removal",
      TEXT_TIER,
      (found: CapsuleHost) => found.anchor,
    ],
    ["had no size, at the next size report", NO_SIZE, () => document.body],
  ])("lets go of both boxes of a host that left the page while its image %s", async (
    _name,
    before,
    reported,
  ) => {
    const id = make.appId();
    const { ui, flush, watched, sized } = setup(new Map([[id, AI]]));
    const { found, resize } = imageHost(id, TEXT_TIER);
    labelOn(found, NO_SIZE);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(watched.size).toBe(2);
    resize(before);
    sized(found.anchor, before);
    await flush();
    found.element.remove();
    sized(reported(found), NO_SIZE);
    expect(watched.size).toBe(0);
  });

  it("lets go of the size watch on pagehide and watches again on a return", async () => {
    const id = make.appId();
    const { ui, flush, watched, disconnects } = setup(new Map([[id, AI]]));
    const { found } = imageHost(id, NO_SIZE);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(watched.size).toBe(1);
    window.dispatchEvent(pageTransition("pagehide"));
    expect(disconnects()).toBe(1);
    expect(watched.size).toBe(0);
    window.dispatchEvent(pageTransition("pageshow"));
    await flush();
    expect([...watched]).toEqual([found.anchor]);
  });

  it("stops listening for pagehide when stopped", () => {
    const { ui, disconnects } = setup(new Map());
    ui.stop();
    expect(disconnects()).toBe(0);
    window.dispatchEvent(new Event("pagehide"));
    expect(disconnects()).toBe(0);
  });

  it("watches a small image, which may grow, but not a host without a badge", async () => {
    const small = make.appId();
    const unbadged = make.appId();
    const { ui, flush, watched } = setup(
      new Map<AppId, AiVerdict>([[small, AI], [unbadged, NOT_DISCLOSED]]),
    );
    const { found } = imageHost(small, SMALL);
    ui.render({ found: [found], changed: [] });
    await flush();
    ui.render({ found: [imageHost(unbadged, NO_SIZE).found], changed: [] });
    await flush();
    expect([...watched]).toEqual([found.anchor]);
  });

  it.each<readonly [string, (ui: CapsuleUi, found: CapsuleHost, allowed: Set<AppId>) => void]>([
    ["has no badge to show", (ui, found, allowed) => {
      allowed.add(found.appId);
      ui.refresh();
    }],
    ["shows another app", (ui, found) => {
      ui.render({ found: [{ ...found, appId: make.appId() }], changed: [] });
    }],
  ])("lets go of the image and label boxes once the host %s", async (_name, act) => {
    const id = make.appId();
    const allowed = new Set<AppId>();
    const { ui, flush, watched } = setup(new Map([[id, AI]]), { allowed });
    const { found } = imageHost(id, TEXT_TIER);
    // A new record with no badge unwatches the image box itself; the label box shows the release.
    labelOn(found, NO_SIZE);
    ui.render({ found: [found], changed: [] });
    await flush();
    expect(watched.size).toBe(2);
    act(ui, found, allowed);
    await flush();
    expect(watched.size).toBe(0);
  });

  it("draws a changed host again from its known verdict, without a new detection", async () => {
    const id = make.appId();
    const { ui, detect, views, flush } = setup(new Map([[id, NOT_DISCLOSED]]));
    const found = host(id);
    ui.render({ found: [found], changed: [] });
    await flush();
    ui.render({ found: [], changed: [found] });
    await flush();
    expect(detect).toHaveBeenCalledTimes(1);
    expect(views).toHaveLength(2);
  });

  it("gives the renderers a verdict and an allow-list flag for every kind", async () => {
    const id = make.appId();
    const { ui, views, flush } = setup(new Map([[id, AI]]));
    ui.render({ found: [host(id)], changed: [] });
    await flush();
    expect(Object.keys(viewAt(views, 0).verdicts)).toStrictEqual([...KIND_IDS]);
    expect(Object.keys(viewAt(views, 0).allowed)).toStrictEqual([...KIND_IDS]);
  });

  it("redraws the hosts of an app after an allow-list change", async () => {
    const id = make.appId();
    const allowed = new Set<AppId>();
    const { ui, views, flush } = setup(new Map([[id, AI]]), { allowed });
    ui.render({ found: [host(id)], changed: [] });
    await flush();
    allowed.add(id);
    ui.refresh(new Set([id]));
    await flush();
    expect(views.map((view) => view.allowed.ai)).toEqual([false, true]);
    ui.refresh(new Set([make.appId()]));
    await flush();
    expect(views).toHaveLength(2);
  });

  it("asks again about the hosts whose verdicts are stale, and draws the new answer", async () => {
    const id = make.appId();
    const { ui, detect, views, flush } = setup(new Map([[id, AI]]));
    ui.render({ found: [host(id)], changed: [] });
    await flush();
    ui.redetect(() => false);
    await flush();
    expect(detect).toHaveBeenCalledTimes(1);
    ui.redetect((verdicts) => verdicts.ai.state === "disclosed");
    await flush();
    expect(detect.mock.calls.map(([ids]) => ids)).toStrictEqual([[id], [id]]);
    expect(views).toHaveLength(2);
  });

  describe("for a DLC", () => {
    const BASE = make.appId();
    const DLC = make.appId();

    /** The real predicate over an ignore list, as the composition root wires it. */
    function ignoring(setupList: (ignored: ReturnType<typeof make.ignored>) => void) {
      const ignored = make.ignored();
      setupList(ignored);
      return (id: AppId, kind: KindId, related: Relations) => isIgnored(ignored, id, kind, related);
    }

    it("asks whether the game is ignored with the base game Steam named", async () => {
      const asked = fake.spy((_id: AppId, _kind: KindId, _related: Relations) => false);
      const { ui, flush } = setup(new Map([[DLC, AI]]), {
        others: { parent: BASE },
        isAllowed: asked,
      });
      ui.render({ found: [host(DLC)], changed: [] });
      await flush();
      expect(asked).toHaveBeenCalledWith(DLC, "ai", expect.objectContaining({ parent: BASE }));
      expect(asked).toHaveBeenCalledTimes(KIND_IDS.length);
    });

    it("flags a DLC of a base game ignored for one kind in that kind only", async () => {
      const isAllowed = ignoring((ignored) => ignored.games.ai.add(BASE));
      const { ui, views, flush } = setup(new Map([[DLC, AI]]), {
        others: { parent: BASE, pvp: PVP },
        isAllowed,
      });
      ui.render({ found: [host(DLC)], changed: [] });
      await flush();
      expect(viewAt(views, 0).allowed.ai).toBe(true);
      expect(viewAt(views, 0).allowed.pvp).toBe(false);
      expect(viewAt(views, 0).slot).toMatchObject({ kind: "full" });
    });

    it("gives a DLC whose only disclosure is ignored through its base game no slot", async () => {
      const isAllowed = ignoring((ignored) => ignored.games.all.add(BASE));
      const { ui, views, flush } = setup(new Map([[DLC, AI]]), {
        others: { parent: BASE },
        isAllowed,
      });
      ui.render({ found: [host(DLC)], changed: [] });
      await flush();
      const { slot, allowed } = viewAt(views, 0);
      expect(slot).toBeUndefined();
      expect(KIND_IDS.every((kind) => allowed[kind])).toBe(true);
    });

    it("draws the DLC again when its base game is ignored or restored, and only then", async () => {
      const ignored = make.ignored();
      const { ui, views, flush } = setup(new Map([[DLC, AI]]), {
        others: { parent: BASE },
        isAllowed: (id, kind, related) => isIgnored(ignored, id, kind, related),
      });
      ui.render({ found: [host(DLC)], changed: [] });
      await flush();
      ignored.games.ai.add(BASE);
      ui.refresh(new Set([BASE]));
      await flush();
      ui.refresh(new Set([make.appId()]));
      await flush();
      ignored.games.ai.delete(BASE);
      ui.refresh(new Set([BASE]));
      await flush();
      expect(views.map((view) => view.allowed.ai)).toEqual([false, true, false]);
    });

    it("leaves a DLC with no known base game on its own entries", async () => {
      const isAllowed = ignoring((ignored) => ignored.games.all.add(BASE));
      const { ui, views, flush } = setup(new Map([[DLC, AI]]), { isAllowed });
      ui.render({ found: [host(DLC)], changed: [] });
      await flush();
      expect(viewAt(views, 0).allowed.ai).toBe(false);
    });
  });

  it("draws and counts each GetItems batch before the next one answers", async () => {
    const ids = make.appIds(2);
    setBody(ids.map((id) => `<div data-tks-appid="${String(id)}"><span></span></div>`).join(""));
    const hosts = [...document.querySelectorAll("[data-tks-appid]")].map((element, index) => ({
      element,
      appId: ids[index] ?? make.appId(),
      placement: ROW,
      anchor: element.firstElementChild ?? element,
    }));
    const http = fake.heldHttp([make.item.route(ids.map((id) => make.item.disclosed(id)))]);
    const progress = createLoadProgress(() => undefined);
    const frames = fake.queue();
    const drawn: Element[] = [];
    const ui = createCapsuleUi({
      document,
      detector: createGetItemsDetector({
        http,
        language: "english",
        limits: { ...DEFAULT_BATCH_LIMITS, maxIds: 1 },
      }),
      renderers: [{ render: (view) => drawn.push(view.host) }],
      isAllowed: () => false,
      isBadged: () => true,
      frame: framePhases(frames.frame),
      progress,
      logger: fake.logger().logger,
    });
    const answer = async () => {
      await nextTask();
      http.answerNext();
      await nextTask();
      frames.run();
    };
    ui.render({ found: hosts, changed: [] });
    await answer();
    expect(drawn).toStrictEqual([hosts[0]?.element]);
    expect(progress.snapshot()).toStrictEqual({ total: 2, answered: 1, unknown: 0, failed: 0 });
    await answer();
    expect(drawn).toStrictEqual(hosts.map((each) => each.element));
    expect(http.calls).toHaveLength(2);
  });

  it.each(
    [
      ["an ID the answer leaves out", fake.partialDetector(new Map()), 0],
      ["a lookup that rejects, and logs it", fake.rejectingDetector(), 1],
    ] as const,
  )("counts and draws as failed %s", async (_name, detector, logged) => {
    const { logger, sink } = fake.logger();
    const progress = createLoadProgress(() => undefined);
    const frames = fake.queue();
    const views: HostView[] = [];
    const ui = createCapsuleUi({
      document,
      detector,
      renderers: [{ render: (view) => views.push(view) }],
      isAllowed: () => false,
      isBadged: () => true,
      frame: framePhases(frames.frame),
      progress,
      logger,
    });
    ui.render({ found: [host(make.appId())], changed: [] });
    await nextTask();
    frames.run();
    expect(progress.snapshot()).toStrictEqual({ total: 1, answered: 1, unknown: 1, failed: 1 });
    expect(viewAt(views, -1)).toMatchObject({ verdicts: UNKNOWN_KINDS.error, pending: false });
    expect(sink.error).toHaveBeenCalledTimes(logged);
  });

  describe("after a transient answer", () => {
    const DISCLOSED = make.verdicts({ ai: AI });
    const ERROR = make.verdicts.uniform("error");
    const MISSING = make.verdicts.uniform("missing");
    const LIMITED = make.verdicts.uniform("rate-limited");
    const MALFORMED = make.verdicts.uniform("malformed");
    const stay = (_found: CapsuleHost) => undefined;
    const leave = (found: CapsuleHost) => {
      found.element.remove();
    };

    /** A capsule UI over `detector` on manual frames and retry timers. */
    function retrying<D extends Detector>(detector: D) {
      const frames = fake.queue();
      const timers = fake.queue();
      const views: HostView[] = [];
      const progress = createLoadProgress(() => undefined);
      const ui = createCapsuleUi({
        document,
        detector,
        renderers: [{ render: (view) => views.push(view) }],
        isAllowed: () => false,
        isBadged: () => true,
        frame: framePhases(frames.frame),
        delay: timers.delay,
        progress,
        logger: fake.logger().logger,
      });
      /** Lets the pending lookup answer, then draws. */
      const answered = async () => {
        await nextTask();
        frames.run();
      };
      return { ui, detector, timers, views, answered, progress };
    }

    // After the calls: whether the last draw shows chips and waits for a retry, then how many
    // games the load progress counts as still unknown and as failed
    it.each(
      [
        ["unknown error: asked again", [ERROR, DISCLOSED], stay, 2, true, false, 0, 0],
        ["unknown rate-limited: asked again", [LIMITED, DISCLOSED], stay, 2, true, false, 0, 0],
        [
          "a host that left the page: not asked again",
          [ERROR, DISCLOSED],
          leave,
          1,
          false,
          true,
          1,
          1,
        ],
        [
          "unknown missing, which is stored: not asked again",
          [MISSING, DISCLOSED],
          stay,
          1,
          false,
          false,
          1,
          0,
        ],
        [
          "rate-limited every time: asked twice more",
          [LIMITED],
          stay,
          1 + MAX_RETRIES,
          false,
          false,
          1,
          1,
        ],
      ] as const,
    )("%s", async (_name, answers, after, calls, chips, pending, unknown, failed) => {
      const { ui, detector, timers, views, answered, progress } = retrying(
        fake.turnDetector(answers),
      );
      const found = host(make.appId());
      ui.render({ found: [found], changed: [] });
      for (let round = 0; round <= MAX_RETRIES + 1; round++) {
        await answered();
        after(found);
        timers.run();
      }
      expect(detector.calls).toHaveLength(calls);
      expect(timers.size).toBe(0);
      expect(viewAt(views, -1).pending).toBe(pending);
      expect(viewAt(views, -1).slot !== undefined).toBe(chips);
      expect(progress.snapshot()).toStrictEqual({ total: 1, answered: 1, unknown, failed });
    });

    it.each<readonly [string, (ui: CapsuleUi) => void]>([
      ["pagehide", () => window.dispatchEvent(new Event("pagehide"))],
      ["stop", (ui) => {
        ui.stop();
      }],
    ])("cancels the pending retry on %s, counts its game as unknown and draws no more", async (
      _end,
      end,
    ) => {
      const { ui, timers, views, answered, progress } = retrying(fake.turnDetector([ERROR]));
      ui.render({ found: [host(make.appId())], changed: [] });
      await answered();
      expect(timers.size).toBe(1);
      const drawn = views.length;
      end(ui);
      await answered();
      expect(timers.size).toBe(0);
      expect(views).toHaveLength(drawn);
      expect(progress.snapshot()).toStrictEqual({ total: 1, answered: 1, unknown: 1, failed: 1 });
    });

    const GAME = make.appId();
    const DEMO = { ...MALFORMED, demo: true, parent: GAME } as const;
    it.each<
      readonly [
        string,
        readonly [KindVerdicts, ...KindVerdicts[]],
        (ui: CapsuleUi, found: CapsuleHost) => void,
        (id: AppId) => { games?: readonly AppId[]; forget?: readonly AppId[]; },
      ]
    >([
      ["a lookup that failed for good: the game", [MALFORMED], () => undefined, (id) => ({
        games: [id],
        forget: [id],
      })],
      ["a demo's failed lookup: with its full game", [DEMO], () => undefined, (id) => ({
        games: [id],
        forget: [id, GAME],
      })],
      ["a lookup with a retry round ahead: nothing", [ERROR], () => undefined, () => ({})],
      ["an answer: nothing", [DISCLOSED], () => undefined, () => ({})],
      ["a host that left the page: nothing", [MALFORMED], (_ui, found) => {
        leave(found);
      }, () => ({})],
      ["a host taken by a recheck before: nothing", [MALFORMED], (ui) => {
        ui.recheck();
      }, () => ({})],
    ])("takes to recheck %s", async (_name, answers, arrange, expected) => {
      const { ui, answered } = retrying(fake.turnDetector(answers));
      const found = host(make.appId());
      ui.render({ found: [found], changed: [] });
      await answered();
      arrange(ui, found);
      const taken = ui.recheck();
      expect({ games: taken?.games, forget: taken?.forget }).toStrictEqual({
        games: undefined,
        forget: undefined,
        ...expected(found.appId),
      });
    });

    it("asks once more for a taken host and draws its answer", async () => {
      const { ui, detector, views, answered, progress } = retrying(
        fake.turnDetector([MALFORMED, DISCLOSED]),
      );
      ui.render({ found: [host(make.appId())], changed: [] });
      await answered();
      ui.recheck()?.lookUp();
      await answered();
      expect(detector.calls).toHaveLength(2);
      expect(viewAt(views, -1).slot).toBeDefined();
      expect(progress.snapshot()).toMatchObject({ unknown: 0, failed: 0 });
    });

    /** A reuse case's harness over a held detector, and the render that reuses the host. */
    type Reuse = ReturnType<typeof retrying<HeldDetector>> & { readonly reuse: () => void; };

    // The old answer lands after the reuse, or first, and its retry round finds the host reused.
    it.each<readonly [string, (steps: Reuse) => Promise<void>]>([
      ["after the reuse", async ({ detector, reuse, answered }) => {
        reuse();
        detector.release();
        await answered();
      }],
      [
        "before the reuse and the next frame",
        async ({ detector, reuse, answered, timers }) => {
          detector.release();
          await nextTask();
          reuse();
          detector.release();
          await answered();
          timers.run();
        },
      ],
    ])(
      "leaves a reused host to the new game when the old answer lands %s",
      async (_name, steps) => {
        const first = host(make.appId());
        const detector = fake.heldDetector((id) => id === first.appId ? ERROR : DISCLOSED);
        const harness = retrying(detector);
        const reuse = () => {
          harness.ui.render({ found: [{ ...first, appId: make.appId() }], changed: [] });
        };
        harness.ui.render({ found: [first], changed: [] });
        await steps({ ...harness, reuse });
        expect(detector.calls).toHaveLength(2);
        expect(harness.views.map((view) => view.verdicts)).toStrictEqual([DISCLOSED]);
        expect(harness.progress.snapshot()).toMatchObject({ total: 2, answered: 2 });
      },
    );
  });
});
