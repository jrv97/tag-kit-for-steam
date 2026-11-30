import type { Http } from "../ports";

/** App page requests per page view for the HTML fallback (ADR 0001). */
export const DEFAULT_HTML_BUDGET = 10;

/**
 * An `Http` decorator that sends at most `limit` requests in one page view, then withholds.
 * A sent request keeps its slot, whatever the answer. A request `inner` withholds gets it back.
 */
export function createBudgetedHttp(inner: Http, limit = DEFAULT_HTML_BUDGET): Http {
  let left = limit;
  return {
    async get(url) {
      if (left <= 0) {
        return { kind: "withheld" };
      }
      // Taken before the await, so overlapping requests cannot pass the budget together.
      left -= 1;
      const result = await inner.get(url);
      if (result.kind === "withheld") {
        left += 1;
      }
      return result;
    },
  };
}
