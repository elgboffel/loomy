/**
 * Ops/debug log facade. Thin aliases of `Effect.log*` so call sites never touch
 * `console.*` and the backend stays swappable via `logLayer`.
 *
 * This is the ephemeral operator stream only — it goes to stderr so stdout stays
 * clean for real output. The durable event log is a separate concern.
 */

import { Effect, Layer, Logger } from "effect";

/** Ops log facade — `log.info` / `log.debug` / `log.warning` / `log.error`. */
export const log = {
  debug: Effect.logDebug,
  info: Effect.logInfo,
  warning: Effect.logWarning,
  error: Effect.logError,
} as const;

const writeStderr = (line: string): void => {
  process.stderr.write(`${line}\n`);
};

const opsLogger = Logger.logfmtLogger.pipe(Logger.map(writeStderr));

/**
 * Backend Logger: logfmt lines on stderr. Swap this Layer to change output;
 * never wrap call sites.
 *
 * Both stock loggers are removed explicitly: `BunRuntime` installs
 * `prettyLoggerDefault`, so replacing only `defaultLogger` would leave it in place
 * and every line would print twice.
 */
export const logLayer = Layer.mergeAll(
  Logger.remove(Logger.defaultLogger),
  Logger.remove(Logger.prettyLoggerDefault),
  Logger.add(opsLogger),
);
