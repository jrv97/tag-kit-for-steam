import { TksError } from "../errors";
import type { MessageKey, MessageParams } from "../i18n/keys.gen";
import type { Logger } from "../log";
import type { MessageCatalog } from "../ports";

/** What a failure is logged and worded with. */
export interface FailureDeps {
  readonly i18n: MessageCatalog;
  readonly logger: Pick<Logger, "error">;
}

/** Logs the failure `code` names with its cause, and returns the text of the line that shows it. */
export function failureText<K extends MessageKey>(
  { i18n, logger }: FailureDeps,
  code: K,
  params: MessageParams[K],
  cause: unknown,
): string {
  logger.error(new TksError(code, params, { cause }));
  return i18n.t(code, params);
}
