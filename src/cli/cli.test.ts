import { BunContext } from "@effect/platform-bun";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import type { LoomyConfig } from "../config/schema.ts";
import { buildCli, hoistBuiltinFlags, preScanConfigPath } from "./cli.ts";
import { type CommandInvocation, CommandRunner } from "./runner/runner.ts";

const config: LoomyConfig = {
  commands: {
    greet: { description: "say hello" },
    build: { description: "build the thing" },
  },
};

/** Records invocations instead of running them, so tests assert on resolution. */
const recordingRunner = (into: Array<CommandInvocation>): Layer.Layer<CommandRunner> =>
  Layer.succeed(
    CommandRunner,
    new CommandRunner({
      run: (invocation) => Effect.sync(() => void into.push(invocation)),
    }),
  );

const runCli = (
  argv: ReadonlyArray<string>,
  into: Array<CommandInvocation>,
): Effect.Effect<void, unknown> =>
  buildCli(config)(["bun", "loomy", ...argv]).pipe(
    Effect.provide(Layer.merge(BunContext.layer, recordingRunner(into))),
  );

describe("preScanConfigPath", () => {
  it("finds --config with a separate value", () => {
    expect(preScanConfigPath(["--config", "/a/loomy.config.ts", "greet"])).toBe(
      "/a/loomy.config.ts",
    );
  });

  it("finds --config= with an inline value", () => {
    expect(preScanConfigPath(["--config=/a/x.ts", "greet"])).toBe("/a/x.ts");
  });

  it("is undefined when --config is absent", () => {
    expect(preScanConfigPath(["greet"])).toBeUndefined();
  });
});

describe("hoistBuiltinFlags", () => {
  it("moves --help ahead of parent options", () => {
    expect(hoistBuiltinFlags(["--config", "x", "--help"])).toEqual(["--help", "--config", "x"]);
  });

  it("moves --version ahead of parent options", () => {
    expect(hoistBuiltinFlags(["--config=x", "--version"])).toEqual(["--version", "--config=x"]);
  });

  it("leaves argv without builtin flags untouched", () => {
    expect(hoistBuiltinFlags(["greet", "world"])).toEqual(["greet", "world"]);
  });

  it("leaves an already-leading builtin flag in place", () => {
    expect(hoistBuiltinFlags(["--help", "--config", "x"])).toEqual(["--help", "--config", "x"]);
  });

  it("does not treat a --config value as a builtin flag", () => {
    expect(hoistBuiltinFlags(["--config", "--help"])).toEqual(["--config", "--help"]);
  });
});

describe("buildCli", () => {
  it.effect("resolves a command defined in the config", () =>
    Effect.gen(function* () {
      const invocations: Array<CommandInvocation> = [];
      yield* runCli(["greet"], invocations);
      expect(invocations).toHaveLength(1);
      expect(invocations[0]?.name).toBe("greet");
      expect(invocations[0]?.definition.description).toBe("say hello");
    }),
  );

  it.effect("forwards arguments after the command name untouched", () =>
    Effect.gen(function* () {
      const invocations: Array<CommandInvocation> = [];
      yield* runCli(["greet", "world", "--loud"], invocations);
      expect(invocations[0]?.args).toEqual(["world", "--loud"]);
    }),
  );

  it.effect("resolves each configured command", () =>
    Effect.gen(function* () {
      const invocations: Array<CommandInvocation> = [];
      yield* runCli(["build"], invocations);
      expect(invocations[0]?.name).toBe("build");
    }),
  );

  it.effect("fails on an unknown command without invoking the runner", () =>
    Effect.gen(function* () {
      const invocations: Array<CommandInvocation> = [];
      const exit = yield* Effect.exit(runCli(["nope"], invocations));
      expect(exit._tag).toBe("Failure");
      expect(invocations).toHaveLength(0);
    }),
  );

  it.effect("does not invoke the runner for --help", () =>
    Effect.gen(function* () {
      const invocations: Array<CommandInvocation> = [];
      yield* Effect.exit(runCli(["--help"], invocations));
      expect(invocations).toHaveLength(0);
    }),
  );

  it.effect("accepts a config with no commands without failing to build", () =>
    Effect.gen(function* () {
      const invocations: Array<CommandInvocation> = [];
      const exit = yield* Effect.exit(
        buildCli({ commands: {} })(["bun", "loomy", "--version"]).pipe(
          Effect.provide(Layer.merge(BunContext.layer, recordingRunner(invocations))),
        ),
      );
      expect(exit._tag).toBe("Success");
    }),
  );
});
