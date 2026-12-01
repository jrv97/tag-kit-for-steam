import { describe, expect, it } from "vitest";
import { make } from "../../tests/helpers/factory";
import type { AnyDisclosed } from "./kinds/verdicts";
import { sameList } from "./lists";

describe("sameList", () => {
  const ai = make.verdict.disclosed("ai");
  const drm = make.verdict.disclosed("drm");
  const pvp = make.verdict.disclosed("pvp");
  const sameKind = (x: AnyDisclosed, y: AnyDisclosed) => x.kind === y.kind;

  it.each<
    readonly [
      string,
      readonly AnyDisclosed[],
      readonly AnyDisclosed[],
      typeof sameKind | undefined,
      boolean,
    ]
  >([
    ["holds for two empty lists", [], [], undefined, true],
    ["holds for the very same items in the same order", [ai, drm], [ai, drm], undefined, true],
    ["fails on another order", [ai, drm], [drm, ai], undefined, false],
    ["fails on a longer list", [ai], [ai, pvp], undefined, false],
    ["fails on a shorter list", [ai, drm], [ai], undefined, false],
    ["fails on a copy of an item", [ai], [{ ...ai }], undefined, false],
    ["holds for a copy its rule finds equal", [ai, drm], [{ ...ai }, { ...drm }], sameKind, true],
    ["fails where its rule tells items apart", [ai], [drm], sameKind, false],
  ])("%s", (_name, a, b, equal, same) => {
    expect(sameList(a, b, equal)).toBe(same);
  });
});
