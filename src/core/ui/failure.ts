import type { TksError } from "../errors";
import type { Logger } from "../log";
import type { MessageCatalog } from "../ports";

/** Logs a failure with its cause and returns its catalog text, for the line that shows it. */
export function failureText(
  { i18n, logger }: { readonly i18n: MessageCatalog; readonly logger: Pick<Logger, "error">; },
  error: TksError,
): string {
  logger.error(error);
  return i18n.t(error.code, error.params);
}
