import { describe, expect, it } from "@effect/vitest";
import { Effect, Logger, LogLevel } from "effect";
import { log } from "./logger.ts";

interface Captured {
  readonly level: string;
  readonly message: unknown;
  readonly annotations: Record<string, unknown>;
}

const capture = (effect: Effect.Effect<void>): Effect.Effect<ReadonlyArray<Captured>> =>
  Effect.gen(function* () {
    const captured: Array<Captured> = [];
    const capturing = Logger.replace(
      Logger.defaultLogger,
      Logger.make(({ logLevel, message, annotations }) => {
        captured.push({
          level: logLevel.label,
          message,
          annotations: Object.fromEntries(annotations),
        });
      }),
    );
    yield* effect.pipe(Effect.provide(capturing));
    return captured;
  });

describe("log", () => {
  it.effect("emits an info message at INFO level", () =>
    Effect.gen(function* () {
      const captured = yield* capture(log.info("engine started"));
      expect(captured).toHaveLength(1);
      expect(captured[0]?.level).toBe("INFO");
      expect(captured[0]?.message).toEqual(["engine started"]);
    }),
  );

  it.effect("emits an error message at ERROR level", () =>
    Effect.gen(function* () {
      const captured = yield* capture(log.error("config unreadable"));
      expect(captured[0]?.level).toBe("ERROR");
    }),
  );

  it.effect("emits a warning message at WARN level", () =>
    Effect.gen(function* () {
      const captured = yield* capture(log.warning("falling back"));
      expect(captured[0]?.level).toBe("WARN");
    }),
  );

  it.effect("emits a debug message at DEBUG level", () =>
    Effect.gen(function* () {
      const captured = yield* capture(
        log.debug("candidate checked").pipe(Logger.withMinimumLogLevel(LogLevel.Debug)),
      );
      expect(captured[0]?.level).toBe("DEBUG");
    }),
  );

  it.effect("carries structured annotations rather than concatenated context", () =>
    Effect.gen(function* () {
      const captured = yield* capture(
        log.info("command dispatched").pipe(Effect.annotateLogs({ command: "greet" })),
      );
      expect(captured[0]?.annotations).toEqual({ command: "greet" });
    }),
  );
});
