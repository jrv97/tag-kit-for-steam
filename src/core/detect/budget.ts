import type { Http } from "../ports";
import { WITHHELD } from "./throttle";

/** App page requests per page view for the HTML fallback (ADR 0001). */
export const DEFAULT_HTML_BUDGET = 10;

/**
 * An `Http` decorator that sends at most `limit` requests, then withholds. `app.ts` builds one
 * per page view. A sent request keeps its slot; one `inner` withholds gets it back.
 */
export function createBudgetedHttp(inner: Http, limit = DEFAULT_HTML_BUDGET): Http {
  let left = limit;
  return {
    async get(url) {
      if (left <= 0) {
        return WITHHELD;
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
