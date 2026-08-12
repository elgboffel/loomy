#!/usr/bin/env bun
/**
 * Composition root and the only run site. Everything below returns effects;
 * this file provides the platform layers, renders failures, and sets the exit code.
 */

import { ValidationError } from "@effect/cli";
import { BunContext, BunRuntime } from "@effect/platform-bun";
import { Effect, Layer } from "effect";
import { buildCli, hoistBuiltinFlags, preScanConfigPath } from "./cli/cli.ts";
import { CommandRunner } from "./cli/runner/runner.ts";
import { log, logLayer } from "./common/logger/logger.ts";
import { discoverConfig } from "./config/config.ts";
import { loadConfig } from "./config/load.ts";
import type { LoomyConfig } from "./config/schema.ts";

const EMPTY_CONFIG: LoomyConfig = { commands: {} };
const HELP_FLAGS = ["--help", "-h", "--version", "-v"];

const failed = (message: string): Effect.Effect<void> =>
  log.error(message).pipe(
    Effect.tap(() =>
      Effect.sync(() => {
        process.exitCode = 1;
      }),
    ),
  );

const program = Effect.gen(function* () {
  const argv = process.argv;
  const args = argv.slice(2);
  // no arguments reads as "tell me what this does"; @effect/cli renders the command
  // tree for --help, so route there rather than hand-writing a second usage string
  const requested = args.length === 0 ? ["--help"] : hoistBuiltinFlags(args);
  const effective = [...argv.slice(0, 2), ...requested];
  const configless = args.length === 0 || args.some((token) => HELP_FLAGS.includes(token));

  const config = yield* discoverConfig({
    startDir: process.cwd(),
    explicitPath: preScanConfigPath(args),
  }).pipe(
    Effect.flatMap(loadConfig),
    // help and version must work outside a loomy project
    Effect.catchTag("ConfigNotFound", (error) =>
      configless ? Effect.succeed(EMPTY_CONFIG) : Effect.fail(error),
    ),
  );

  yield* buildCli(config)(effective);
});

const handled = program.pipe(
  Effect.catchTags({
    ConfigNotFound: (error) =>
      failed(
        `no loomy config found. searched: ${error.searched.join(", ")}. expected one of loomy.config.ts, loomy.config.js, loomy.config.json`,
      ),
    ConfigLoadFailed: (error) => failed(`could not read config at ${error.path}: ${error.cause}`),
    ConfigInvalid: (error) => failed(`invalid config at ${error.path}: ${error.cause}`),
  }),
  Effect.catchAll((error) =>
    // @effect/cli has already rendered usage/errors to the terminal; re-logging would
    // print the same failure twice, so only the exit code is set here
    ValidationError.isValidationError(error)
      ? Effect.sync(() => {
          process.exitCode = 1;
        })
      : failed(`unexpected failure: ${error}`),
  ),
);

BunRuntime.runMain(
  handled.pipe(Effect.provide(Layer.mergeAll(BunContext.layer, logLayer, CommandRunner.Default))),
);
