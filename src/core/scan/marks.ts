import { detach } from "../dom";

// What core writes on store nodes and how it recognizes its own nodes (docs/design/components.mdx,
// "DOM ownership and state"). The scanner, the renderers and the stylesheet share these names.

/** Every element core injects carries a class starting with `tks-`; the scanner skips them. */
export const TKS_NODE = "[class^='tks-'], [class*=' tks-']";

/** On each host: the app ID it shows. */
export const HOST_APPID = "data-tks-appid";
/**
 * On each host once its verdicts are known: the kinds it carries, as kind ids separated by spaces
 * in registry order. A kind that is not disclosed, unknown or ignored for the game is absent. The
 * list filter and the layout rules match one id with `~=`.
 */
export const HOST_KINDS = "data-tks-kinds";
/**
 * On each host whose lookup failed for good: the kinds that failed and are not ignored, as kind
 * ids separated by spaces in registry order. The hidden results notice counts them; no style reads
 * it.
 */
export const HOST_FAILED = "data-tks-failed";
/** On hosts whose placement must not be hidden (`"false"`); the list filter dims them instead. */
export const HOST_HIDEABLE = "data-tks-hideable";
/** Every mark a host carries; `unmarkHost` removes them all. */
const HOST_MARKS = [HOST_APPID, HOST_KINDS, HOST_FAILED, HOST_HIDEABLE] as const;
/** Set on a capsule image box that computes to `position: static`; CSS makes it relative. */
export const ANCHOR_MARK = "data-tks-anchor";

/** Takes what core drew off a host: its marks, its image box's mark and our nodes inside it. */
export function unmarkHost(host: Element): void {
  for (const mark of HOST_MARKS) {
    host.removeAttribute(mark);
  }
  host.removeAttribute(ANCHOR_MARK);
  for (const anchor of host.querySelectorAll(`[${ANCHOR_MARK}]`)) {
    anchor.removeAttribute(ANCHOR_MARK);
  }
  for (const node of host.querySelectorAll(TKS_NODE)) {
    detach(node);
  }
}

/** Whether the element is one of ours: a badge, a banner host or anything else core injected. */
export function isTksNode(element: Element): boolean {
  return element.matches(TKS_NODE);
}

/** Whether the element is one of ours or sits inside one. */
export function isInTksNode(element: Element): boolean {
  return element.closest(TKS_NODE) !== null;
}
