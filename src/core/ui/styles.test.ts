import { describe, expect, it } from "vitest";
import { KIND_IDS } from "../kinds/id";
import { PLACEMENTS } from "../scan/placements";
import { RESERVE_PROPERTY } from "./badge";
import { REVEAL_ATTRIBUTE } from "./hidden-notice";
import { colorProperty } from "./kind-attributes";
import { adoptStyles, BANNER_CSS, DIALOG_CSS, PAGE_CSS, SETTINGS_CSS, TOKENS_CSS } from "./styles";

const RULES = { PAGE_CSS, BANNER_CSS, SETTINGS_CSS, DIALOG_CSS };

/** The custom properties a text declares. */
function declared(css: string): ReadonlySet<string | undefined> {
  return new Set([...css.matchAll(/(--tks-[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
}

const DEFINED = declared(TOKENS_CSS);
/** What the app writes on elements (a tag's color on the root), so no stylesheet declares it. */
const WRITTEN = new Set([...KIND_IDS.map(colorProperty), RESERVE_PROPERTY]);

describe("generated stylesheets", () => {
  // A name is defined by tokens.css, by the app (a tag's color) or by the sheet itself (the shades
  // it derives from that color). A fallback counts as a use.
  it.each(Object.entries(RULES))("%s uses only tokens that tokens.css defines", (_name, css) => {
    const own = declared(css);
    const used = [...css.matchAll(/var\((--tks-[a-z0-9-]+)[,)]/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(0);
    expect(
      used.filter((name) => !DEFINED.has(name) && !own.has(name) && !WRITTEN.has(name ?? "")),
    ).toEqual([]);
  });

  it.each(Object.entries({ TOKENS_CSS, ...RULES }))("%s carries no comments", (_name, css) => {
    expect(css).not.toContain("/*");
  });

  it.each(Object.entries(RULES))("%s carries no copy", (_name, css) => {
    const contents = [...css.matchAll(/(?<![\w-])content:\s*([^;]+);/g)].map((match) => match[1]);
    expect(contents.every((value) => value === '""')).toBe(true);
  });

  // The dialog sits beside SETTINGS_CSS in its shadow root, which already carries them.
  it.each(Object.entries({ PAGE_CSS, BANNER_CSS, SETTINGS_CSS }))(
    "%s inlines the shared rules",
    (_name, css) => {
      expect(css).toContain(".tks-vh {");
      expect(css).not.toContain("@import");
    },
  );
});

/** One CSS rule: its selectors, whitespace squeezed, and its declarations. */
interface Rule {
  readonly selectors: readonly string[];
  readonly body: string;
}

function rulesOf(css: string): readonly Rule[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, head = "", body = ""]) => ({
    // A comma inside parentheses, as in :is(:hover, :focus-within), does not end a selector.
    selectors: head.split(/,(?![^()]*\))/).map((selector) => selector.trim().replace(/\s+/g, " "))
      .filter((selector) => selector !== ""),
    body,
  }));
}

/** The declarations of every rule whose selector list reads `list`, as in "a, b", in order. */
function rule(css: string, list: string): string {
  return rulesOf(css).filter((each) => each.selectors.join(", ") === list).map((each) => each.body)
    .join("");
}

/** A token's value as tokens.css writes it. */
const token = (name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(TOKENS_CSS)?.[1];

/** The chip rule's selector list: one rule draws both tiers. */
const CHIPS = ".tks-badge, .tks-compact";

/** The media condition of the fixed settings frame; smaller windows scroll the whole page. */
const FIXED_FRAME = "(min-width: 800px) and (min-height: 560px)";

/** The rules inside the `@media` block with `condition`; none when the sheet lacks that block. */
function mediaRules(css: string, condition: string): readonly Rule[] {
  const head = css.indexOf(`@media ${condition} {\n`);
  if (head === -1) {
    return [];
  }
  // The block's own closing brace is the first one at the start of a line.
  const start = css.indexOf("{", head) + 1;
  return rulesOf(css.slice(start, css.indexOf("\n}", start)));
}

/** The filter selectors of the rules that declare `declaration`, in the order written. */
function filterSelectors(declaration: string): readonly string[] {
  return rulesOf(PAGE_CSS)
    .filter((rule) => rule.body.includes(declaration))
    .flatMap((rule) => rule.selectors)
    .filter((selector) => selector.startsWith("[data-tks-filter-"));
}

describe("the hidden rule", () => {
  /** The selectors whose rules force `display: none`. */
  const hiding = (css: string) =>
    rulesOf(css).filter((rule) => rule.body.includes("display: none !important"))
      .flatMap((rule) => rule.selectors);

  // Author display rules would otherwise beat the user agent's [hidden] in each of our roots.
  it.each(
    [
      ["PAGE_CSS", [
        ".tks-hovercard[hidden]",
        ".tks-hovercard [hidden]",
        ".tks-list-notice[hidden]",
      ]],
      ["BANNER_CSS", [":host [hidden]"]],
      ["SETTINGS_CSS", [":host [hidden]", ".tks-options [hidden]"]],
    ] as const,
  )("%s hides a [hidden] node of ours and leaves the store's alone", (sheet, selectors) => {
    expect(hiding(RULES[sheet])).toEqual(expect.arrayContaining([...selectors]));
    expect(hiding(RULES[sheet])).not.toContain("[hidden]");
  });
});

describe("the per-kind page rules", () => {
  // The rules list every kind, because no selector can join an attribute on the root element with
  // one on a host. A kind missing from a group fails here instead of silently never matching.
  const dim = (id: string) => `[data-tks-filter-${id}="dim"] [data-tks-kinds~="${id}"]`;
  // A host dims for a hide where it cannot hide, and while the page shows hidden results.
  const hold = (id: string) =>
    `[data-tks-filter-${id}="hide"] [data-tks-kinds~="${id}"]`
    + `:is([data-tks-hideable="false"], [${REVEAL_ATTRIBUTE}] *)`;
  const hide = (id: string) =>
    `[data-tks-filter-${id}="hide"]:not([${REVEAL_ATTRIBUTE}]) [data-tks-kinds~="${id}"]`
    + `:not([data-tks-hideable="false"])`;
  const HOVER = ":is(:hover, :focus-within)";

  const GROUPS = [
    {
      name: "dims a host",
      declaration: "filter: opacity(var(--tks-dim-opacity)) !important",
      selectors: (id: string) => [dim(id), hold(id)],
    },
    {
      name: "restores a hovered or focused host",
      declaration: "filter: none !important",
      selectors: (id: string) => [`${dim(id)}${HOVER}`, `${hold(id)}${HOVER}`],
    },
    {
      name: "hides a host",
      declaration: "display: none !important",
      selectors: (id: string) => [hide(id)],
    },
  ];

  it.each(KIND_IDS)("%s appears exactly once in each filter rule group", (id) => {
    for (const group of GROUPS) {
      const declared = filterSelectors(group.declaration);
      for (const selector of group.selectors(id)) {
        expect(declared.filter((each) => each === selector), `${group.name}: ${selector}`)
          .toHaveLength(1);
      }
    }
  });

  it("lists no kind twice and no kind outside the registry in a group", () => {
    for (const group of GROUPS) {
      const declared = filterSelectors(group.declaration);
      expect(new Set(declared).size).toBe(declared.length);
      expect(declared, group.name).toHaveLength(KIND_IDS.length * group.selectors("x").length);
    }
  });

  it("matches no global state, filter or badge attribute", () => {
    expect(PAGE_CSS).not.toContain("data-tks-state");
    expect(PAGE_CSS).not.toContain("data-tks-badges");
    expect(PAGE_CSS).not.toMatch(/data-tks-filter=/);
  });
});

describe("the tag color rules", () => {
  const COLORED = { PAGE_CSS, BANNER_CSS, SETTINGS_CSS };

  // A custom property name cannot be built from an attribute, so each kind has its own rule.
  describe.each(Object.entries(COLORED))("%s", (_name, css) => {
    it.each(KIND_IDS)("reads the color of %s from its root property", (id) => {
      const own = rulesOf(css).filter((each) => each.selectors.includes(`[data-tks-kind="${id}"]`));
      expect(own).toHaveLength(1);
      expect(own[0]?.body.trim()).toBe(`--tks-kind-color: var(${colorProperty(id)});`);
    });

    it.each(["edge", "text", "wash-start", "wash-end"])("derives the %s shade from it", (shade) => {
      const derived = new RegExp(`--tks-tag-${shade}:[^;]*var\\(--tks-kind-color\\)`);
      expect(rule(css, "[data-tks-kind]")).toMatch(derived);
    });

    it("lists no kind outside the registry", () => {
      const listed = rulesOf(css).flatMap((each) => each.selectors).filter((selector) =>
        selector.startsWith('[data-tks-kind="')
      );
      expect(listed).toHaveLength(KIND_IDS.length);
    });
  });

  it("reads a shade on the chip edge, the card title and the wash, falling back to violet", () => {
    // Only a chip's edge takes the color; its surface and text stay the store's.
    expect(rule(PAGE_CSS, CHIPS)).toContain(
      "border: var(--tks-chip-edge-width) solid var(--tks-tag-edge, var(--tks-chip-edge))",
    );
    expect(rule(PAGE_CSS, ".tks-hovercard-title")).toContain(
      "color: var(--tks-tag-text, var(--tks-hovercard-title-fg))",
    );
    const banner = rule(BANNER_CSS, ".tks-banner");
    expect(banner).toContain("var(--tks-tag-wash-start, var(--tks-banner-wash-start))");
    expect(banner).toContain("var(--tks-tag-wash-end, var(--tks-banner-wash-end))");
  });

  it("keeps the wash the shape of the violet wash", () => {
    const token = /--tks-banner-bg:\s*linear-gradient\(\s*(\d+deg),[^%]*?(\d+%),[^%]*?(\d+%)\s*\)/;
    const [, angle, from, to] = token.exec(TOKENS_CSS) ?? [];
    const banner = rule(BANNER_CSS, ".tks-banner");
    expect(banner).toContain(`linear-gradient(\n    ${angle},`);
    expect(banner).toContain(`var(--tks-banner-wash-start)) ${from}`);
    expect(banner).toContain(`var(--tks-banner-wash-end)) ${to}`);
  });
});

describe("the page rule declarations", () => {
  it.each([
    // The hover card stays inside the viewport and scrolls what does not fit.
    [".tks-hovercard", "max-block-size: calc(100vh - 2 * var(--tks-hovercard-offset))"],
    [".tks-hovercard", "overflow-y: auto"],
    [".tks-hovercard", "inline-size: var(--tks-hovercard-inline-size)"],
    // Each detail line clamps, a long DRM text or a EULA name among them.
    [".tks-hovercard-detail", "-webkit-line-clamp: var(--tks-hovercard-detail-lines)"],
    [".tks-hovercard-detail", "overflow: hidden"],
    // A search or DLC row wraps and keeps its title room; the chips wrap inside their group.
    [".search_result_row[data-tks-kinds] .search_name", "flex-wrap: wrap"],
    [
      ".search_result_row[data-tks-kinds] .search_name > .title",
      "flex: 1 1 var(--tks-row-title-basis)",
    ],
    [".game_area_dlc_row[data-tks-kinds] .game_area_dlc_name", "flex-wrap: wrap"],
    ['.tks-chips[data-tks-chips="full"]', "flex-wrap: wrap"],
    ['.tks-chips[data-tks-chips="full"]', "max-inline-size: 100%"],
    // A row with one line for its chips keeps the group to it; its kind chips give way.
    ['.tks-chips[data-tks-fold="true"]', "display: flex"],
    ['.tks-chips[data-tks-fold="true"]', "flex-wrap: nowrap"],
    ['.tks-chips[data-tks-fold="true"] > .tks-badge[data-tks-kind]', "flex: 0 1 auto"],
    // The tag section label takes the store's own label look.
    [".tks-tag-section-label", "color: var(--tks-glance-label-fg)"],
    [".tks-tag-section-label", "font: var(--tks-glance-label-font)"],
    // The hidden results notice takes the store's notice bar look.
    [".tks-list-notice", "background: var(--tks-store-notice-bg)"],
    [".tks-list-notice", "color: var(--tks-store-notice-fg)"],
    [".tks-list-notice", "padding: var(--tks-store-notice-pad)"],
    [".tks-list-notice", "margin-block-end: var(--tks-store-notice-margin-block-end)"],
    [".tks-list-notice", "font: var(--tks-store-notice-font)"],
    [".tks-list-notice-button", "color: var(--tks-store-notice-fg)"],
    [".tks-list-notice-button", "text-decoration: underline"],
    // The "+N" chip stays whole, and a group waiting for its fit check stays out of sight.
    [".tks-compact:not([data-tks-kind])", "flex: none"],
    [".tks-badge", "flex: none"],
    ['.tks-chips[data-tks-fit="pending"]', "visibility: hidden"],
  ])("%s has %s", (selector, declaration) => {
    expect(rule(PAGE_CSS, selector)).toContain(declaration);
  });
});

describe("the chip look", () => {
  /** The chip selectors that may set a look: those of the shared rule and of the tiers. */
  const LOOK = new Set([".tks-badge", ".tks-compact", '.tks-compact[data-tks-size="large"]']);

  // Every surface draws the store's deal label look from one token set, in three size tiers.
  // A chip's visible label alone turns uppercase; its accessible name keeps its case.
  it.each([
    [CHIPS, "background: var(--tks-chip-bg)"],
    [CHIPS, "color: var(--tks-chip-fg)"],
    [CHIPS, "text-transform: none"],
    [
      ".tks-badge > .tks-badge-label, .tks-compact > .tks-compact-label",
      "text-transform: uppercase",
    ],
    [".tks-badge", "font: var(--tks-chip-font-full)"],
    [".tks-compact", "font: var(--tks-chip-font-text)"],
    ['.tks-compact[data-tks-size="large"]', "font: var(--tks-chip-font-large)"],
  ])("%s has %s", (list, declaration) => {
    expect(rule(PAGE_CSS, list)).toContain(declaration);
  });

  // The store's tag chips are 19px tall, so a row with full chips keeps its height.
  it("keeps the full tier 19px tall", () => {
    const px = (name: string): number => {
      const value = token(name) ?? "";
      const alias = /^var\((--tks-[a-z0-9-]+)\)$/.exec(value)?.[1];
      return alias === undefined ? Number.parseFloat(value) : px(alias);
    };
    expect(token("--tks-chip-font-full")).toContain("/ var(--tks-chip-leading-full)");
    expect(
      px("--tks-chip-leading-full") + 2 * px("--tks-chip-pad-block")
        + 2 * px("--tks-chip-edge-width"),
    ).toBe(19);
  });

  describe.each(Object.entries({ PAGE_CSS, SETTINGS_CSS }))("%s", (_name, css) => {
    it("gives no other chip selector a look of its own", () => {
      const named = rulesOf(css)
        .filter((each) =>
          /(?<![\w-])(background|color|border|box-shadow|font)[\w-]*:/.test(each.body)
        )
        .flatMap((each) => each.selectors)
        .filter((selector) => /\.tks-(badge|compact)(?![\w-])/.test(selector));
      expect(new Set(named)).toEqual(LOOK);
    });

    // A forced rule repeats the selectors it overrides, so it wins only by coming later.
    it.each([
      [
        CHIPS,
        "border: var(--tks-chip-edge-width) solid ",
        "border: var(--tks-chip-edge-width) solid CanvasText",
      ],
      [CHIPS, "box-shadow: var(--tks-chip-shadow)", "box-shadow: none"],
      [".tks-tag-section .tks-badge:focus-visible", "outline: ", "outline-color: Highlight"],
    ])("%s overrides %s with %s in forced colors", (list, own, forced) => {
      const text = rule(css, list);
      const at = text.indexOf(own);
      expect(at).toBeGreaterThan(-1);
      expect(text.indexOf(forced, at)).toBeGreaterThan(at);
    });
  });
});

describe("the chips on a narrow row", () => {
  it("keeps the allowance of chips a constant on each placement", () => {
    expect(PLACEMENTS.every((placement) => Number.isInteger(placement.maxChips))).toBe(true);
    expect(PLACEMENTS.find((placement) => placement.id === "search-row")?.maxChips).toBe(3);
  });
});

describe("the compact badge placement", () => {
  const group = rule(PAGE_CSS, '.tks-chips[data-tks-chips="compact"]').replace(/\s+/g, " ");

  it("sits the same distance from the top and the end edge", () => {
    expect(token("--tks-compact-inset-inline")).toBe("var(--tks-compact-inset-block)");
    expect(group).toContain("inset-block-start: var(--tks-compact-inset-block)");
    expect(group).toContain("inset-inline-end: var(--tks-compact-inset-inline)");
  });

  it("ends the group a gap short of the store's labels, or an inset short of the start", () => {
    const limit = /max-inline-size:([^;]+);/.exec(group)?.[1];
    expect(limit).toContain(`var(${RESERVE_PROPERTY}, 0px)`);
    expect(limit).toContain("var(--tks-compact-gap)");
    expect(limit).toContain("var(--tks-compact-inset-inline)");
  });

  // The home carousel stacks its hidden slides over the shown one, with no pointer on them.
  // A chip that took the pointer there would open the card of a game no one can see.
  it("gives a chip no more pointer than its capsule link has", () => {
    const pointers = rulesOf(PAGE_CSS)
      .filter((rule) => rule.selectors.some((selector) => /\.tks-(chips|compact)\b/.test(selector)))
      .flatMap((rule) => [...rule.body.matchAll(/pointer-events:\s*([^;]+);/g)])
      .map((match) => match[1]);
    expect(pointers.length).toBeGreaterThan(0);
    expect(pointers.filter((value) => value !== "none" && value !== "inherit")).toEqual([]);
    const inherits = (selector: string) =>
      rulesOf(PAGE_CSS).some((rule) =>
        rule.selectors.includes(selector) && rule.body.includes("pointer-events: inherit")
      );
    const linked = [
      '.tks-chips[data-tks-chips="compact"][data-tks-in-link="true"]',
      '.tks-chips[data-tks-in-link="true"] > .tks-compact',
    ];
    expect(linked.filter((selector) => !inherits(selector))).toEqual([]);
  });
});

describe("adoptStyles", () => {
  it("adopts a stylesheet once per root", () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    adoptStyles(shadow, BANNER_CSS);
    adoptStyles(shadow, BANNER_CSS);
    expect(shadow.adoptedStyleSheets).toHaveLength(1);
  });
});

describe("the hidden results notice rules", () => {
  it("resets the notice like the other light-DOM components", () => {
    expect(PAGE_CSS).toMatch(/\.tks-list-notice,\n\.tks-list-notice \*/);
  });

  it("keeps the notice a distinct region in forced colors", () => {
    const forced = PAGE_CSS.slice(PAGE_CSS.lastIndexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.tks-list-notice \{\n\s+border: 1px solid CanvasText/);
  });
});

describe("the settings in forced colors", () => {
  const forced = rulesOf(
    SETTINGS_CSS.slice(SETTINGS_CSS.indexOf("@media (forced-colors: active)")),
  );

  it.each([
    ['.tks-tab[aria-selected="true"]', "border-color: Highlight;"],
    ['.tks-power-button[aria-checked="true"]', "background: Highlight;"],
    ['.tks-power-button[aria-checked="true"]:enabled:hover', "background: Highlight;"],
  ])("marks %s with a system color", (selector, declaration) => {
    const bodies = forced.filter((rule) => rule.selectors.includes(selector));
    expect(bodies.map((rule) => rule.body).join("")).toContain(declaration);
  });
});

describe("the settings tab rules", () => {
  const tabRules = rulesOf(SETTINGS_CSS).filter((rule) =>
    rule.selectors.some((selector) => selector.includes(".tks-tab"))
  );

  it("marks the selected tab with strong text", () => {
    const selected = tabRules.filter((rule) =>
      rule.selectors.includes('.tks-tab[aria-selected="true"]')
    );
    expect(selected.map((rule) => rule.body).join("")).toMatch(/font-weight: var\(--tks-weight/);
  });

  it("moves nothing: no transition or animation on a tab", () => {
    expect(tabRules.length).toBeGreaterThan(3);
    expect(tabRules.filter((rule) => /transition|animation/.test(rule.body))).toEqual([]);
  });

  it.each(
    [
      ["SETTINGS_CSS", '.tks-options[data-tks-context="page"]', /block-size: 100dvh/],
      ["SETTINGS_CSS", '.tks-options[data-tks-context="page"]', /margin-block: 0/],
      ["SETTINGS_CSS", ".tks-tabpanel", /overflow-y: auto/],
      ["SETTINGS_CSS", ".tks-tabpanel", /position: relative/],
      ["SETTINGS_CSS", ".tks-tabpanel > :last-child", /margin-block-end: 0/],
      ["SETTINGS_CSS", ".tks-tab", /flex: none/],
      ["DIALOG_CSS", 'dialog[open][data-tks-view="tabs"]', /block-size: calc\(100vh/],
    ] as const,
  )("fixes the frame only from 800 by 560: %s %s", (sheet, selector, declaration) => {
    const found = mediaRules(RULES[sheet], FIXED_FRAME).find(
      (rule) => rule.selectors.includes(selector) && declaration.test(rule.body),
    );
    expect(found?.selectors).toContain(selector);
  });
});

describe("the tag section rules", () => {
  it("leaves no rule for the summary row it replaced", () => {
    expect(PAGE_CSS).not.toContain("tks-summary-row");
    expect(TOKENS_CSS).not.toContain("--tks-summary-chip-inset-inline");
  });

  it("resets the section and its label like the other light-DOM components", () => {
    expect(PAGE_CSS).toMatch(/\.tks-tag-section,\n\.tks-tag-section \*,/);
  });
});

describe("the focus ring", () => {
  it.each(
    [
      ["SETTINGS_CSS", ".tks-tab:focus-visible"],
      ["PAGE_CSS", ".tks-list-notice-button:focus-visible"],
      ["PAGE_CSS", ".tks-tag-section .tks-badge:focus-visible"],
    ] as const,
  )("%s gives %s the shared ring", (sheet, selector) => {
    const found = rulesOf(RULES[sheet]).find((each) => each.selectors.includes(selector));
    expect(found?.body).toContain("outline: var(--tks-focus-width) solid var(--tks-focus-color)");
  });
});
