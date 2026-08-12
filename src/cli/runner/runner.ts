/**
 * The seam between the CLI and the engine.
 *
 * `@effect/cli` subcommand handlers delegate here rather than doing work inline, so
 * the engine slice can replace the Layer without touching argv handling, and tests can
 * assert on what a command resolved to instead of scraping terminal output.
 */

import { Effect } from "effect";
import type { CommandDefinition } from "../../config/schema.ts";

export interface CommandInvocation {
  readonly name: string;
  readonly definition: CommandDefinition;
  /** Arguments after the command name, forwarded untouched. */
  readonly args: ReadonlyArray<string>;
}

/** Human-readable summary of what a command resolved to. Pure; the write is the boundary. */
export const describeInvocation = (invocation: CommandInvocation): string => {
  const suffix =
    invocation.definition.description === undefined
      ? ""
      : ` — ${invocation.definition.description}`;
  const args = invocation.args.length === 0 ? "" : ` [${invocation.args.join(" ")}]`;
  return `resolved command "${invocation.name}"${suffix}${args}`;
};

/**
 * Executes a resolved command.
 *
 * The default implementation only reports what was resolved; executing a command is
 * the engine slice's job.
 */
export class CommandRunner extends Effect.Service<CommandRunner>()("loomy/CommandRunner", {
  sync: () => ({
    run: (invocation: CommandInvocation): Effect.Effect<void> =>
      Effect.sync(() => {
        process.stdout.write(`${describeInvocation(invocation)}\n`);
      }),
  }),
}) {}
