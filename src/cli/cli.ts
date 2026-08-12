/**
 * CLI surface, built on `@effect/cli`.
 *
 * Subcommands are derived from the user's config at runtime, so the command tree
 * cannot be declared statically: the config must be located and loaded first. That is
 * why `--config` is pre-scanned from raw argv before the parser exists — see
 * `preScanConfigPath`.
 */

import { Args, type CliApp, Command, Options, type ValidationError } from "@effect/cli";
import { Effect } from "effect";
import type { CommandDefinition, LoomyConfig } from "../config/schema.ts";
import { CommandRunner } from "./runner/runner.ts";

const VERSION = "0.0.0";
const CONFIG_PREFIX = "--config=";

/**
 * Recover `--config` from raw argv ahead of parsing.
 *
 * Bootstrap only: the config names the subcommands, so it must be loaded before the
 * command tree can be built. `--config` is also declared as a real Option so it is
 * validated and documented in help.
 */
export const preScanConfigPath = (argv: ReadonlyArray<string>): string | undefined => {
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--config") {
      return argv[index + 1];
    }
    if (token?.startsWith(CONFIG_PREFIX)) {
      return token.slice(CONFIG_PREFIX.length);
    }
  }
  return undefined;
};

const BUILTIN_FLAGS = ["--help", "-h", "--version", "-v"];

/**
 * Move `--help`/`--version` to the front of the argument list.
 *
 * `@effect/cli` only matches builtin flags before the parent command's own options, so
 * `loomy --config x --help` otherwise fails as an invalid subcommand instead of
 * printing help. A value following `--config` is never treated as a flag.
 */
export const hoistBuiltinFlags = (args: ReadonlyArray<string>): ReadonlyArray<string> => {
  const builtins: Array<string> = [];
  const remainder: Array<string> = [];
  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === undefined) {
      continue;
    }
    if (token === "--config") {
      const value = args[index + 1];
      remainder.push(token);
      if (value !== undefined) {
        remainder.push(value);
        index += 1;
      }
    } else if (BUILTIN_FLAGS.includes(token)) {
      builtins.push(token);
    } else {
      remainder.push(token);
    }
  }
  return [...builtins, ...remainder];
};

const configOption = Options.text("config").pipe(
  Options.withDescription("config file or directory to use"),
  Options.optional,
);

const passthroughArgs = Args.text({ name: "args" }).pipe(Args.repeated);

const subcommandFor = (name: string, definition: CommandDefinition) =>
  Command.make(name, { args: passthroughArgs }, ({ args }) =>
    Effect.flatMap(CommandRunner, (runner) => runner.run({ name, definition, args })),
  ).pipe(Command.withDescription(definition.description ?? ""));

/**
 * Build the CLI entry point for a loaded config.
 *
 * A: void · E: ValidationError · R: CliApp environment, CommandRunner
 */
export const buildCli = (
  config: LoomyConfig,
): ((
  argv: ReadonlyArray<string>,
) => Effect.Effect<
  void,
  ValidationError.ValidationError,
  CliApp.CliApp.Environment | CommandRunner
>) => {
  const runConfig = { name: "loomy", version: VERSION };
  const root = Command.make("loomy", { config: configOption });
  const [first, ...others] = Object.entries(config.commands).map(([name, definition]) =>
    subcommandFor(name, definition),
  );
  // withSubcommands needs a non-empty tuple; destructuring proves it without a cast
  return first === undefined
    ? Command.run(root, runConfig)
    : Command.run(Command.withSubcommands(root, [first, ...others]), runConfig);
};
