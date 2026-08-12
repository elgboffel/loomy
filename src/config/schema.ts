/**
 * The config schema. External data is `unknown` until decoded here.
 *
 * Kept separate from `load.ts` so `define.ts` can type-import `LoomyConfig` without
 * dragging the loader's runtime dependencies into a user's config file.
 */

import { Schema } from "effect";

/**
 * A command entry. `description` is the only field the foundation understands;
 * remaining keys are carried through untouched for the engine to interpret.
 */
export const CommandDefinition = Schema.Struct(
  { description: Schema.optional(Schema.String) },
  Schema.Record({ key: Schema.String, value: Schema.Unknown }),
);

export type CommandDefinition = Schema.Schema.Type<typeof CommandDefinition>;

export const LoomyConfig = Schema.Struct({
  commands: Schema.Record({ key: Schema.String, value: CommandDefinition }),
});

export type LoomyConfig = Schema.Schema.Type<typeof LoomyConfig>;
