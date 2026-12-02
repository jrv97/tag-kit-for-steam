import { expect, type Mock } from "vitest";
import type { MessageKey, MessageParams } from "../../src/core/i18n/keys.gen";
import { createLogger, type Logger } from "../../src/core/log";
import type { MessageCatalog } from "../../src/core/ports";
import { englishI18n } from "./i18n";
import { spy } from "./spies";

/** One console method, as `ConsoleSink` takes it. */
type ConsoleMethod = (...data: readonly unknown[]) => void;

/** Console mocks that stand in for the browser console. */
export interface ConsoleMocks {
  readonly error: Mock<ConsoleMethod>;
  readonly warn: Mock<ConsoleMethod>;
  readonly info: Mock<ConsoleMethod>;
  readonly debug: Mock<ConsoleMethod>;
}

export interface RecordingLogger {
  readonly logger: Logger;
  /** The console mocks the logger writes to; each call gets `[tks]` and the English text. */
  readonly sink: ConsoleMocks;
}

/** Fresh console mocks, for code that takes a console sink. */
export function consoleMocks(): ConsoleMocks {
  return {
    error: spy<ConsoleMethod>(),
    warn: spy<ConsoleMethod>(),
    info: spy<ConsoleMethod>(),
    debug: spy<ConsoleMethod>(),
  };
}

/** The arguments `sink.error` gets for the failure `code` names, logged with its `cause`. */
export function loggedFailure(
  i18n: MessageCatalog,
  code: MessageKey,
  cause: unknown,
  params: MessageParams[MessageKey] = {},
): readonly [string, string, unknown] {
  return ["[tks]", i18n.t(code, params), expect.objectContaining({ code, cause })];
}

/** A real logger over the English catalog, writing to mocks instead of the console. */
export function recordingLogger(): RecordingLogger {
  const sink = consoleMocks();
  return { logger: createLogger(englishI18n(), sink, true), sink };
}
