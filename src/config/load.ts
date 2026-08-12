/**
 * Config loading: turn a resolved config path into a validated `LoomyConfig`.
 * The file is `unknown` until decoded — strict, because this is our own config,
 * not third-party output to degrade over.
 */

import { FileSystem } from "@effect/platform";
import { Data, Effect, Schema } from "effect";
import { LoomyConfig } from "./schema.ts";

export class ConfigLoadFailed extends Data.TaggedError("ConfigLoadFailed")<{
  readonly path: string;
  readonly cause: unknown;
}> {}

export class ConfigInvalid extends Data.TaggedError("ConfigInvalid")<{
  readonly path: string;
  readonly cause: unknown;
}> {}

/**
 * Decode an already-read config value.
 *
 * A: LoomyConfig · E: ConfigInvalid · R: none
 */
export const decodeConfig = (
  path: string,
  value: unknown,
): Effect.Effect<LoomyConfig, ConfigInvalid> =>
  Schema.decodeUnknown(LoomyConfig)(value).pipe(
    Effect.mapError((cause) => new ConfigInvalid({ path, cause })),
  );

const loadJson = (
  path: string,
): Effect.Effect<LoomyConfig, ConfigLoadFailed | ConfigInvalid, FileSystem.FileSystem> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const contents = yield* fs
      .readFileString(path)
      .pipe(Effect.mapError((cause) => new ConfigLoadFailed({ path, cause })));
    const parsed = yield* Schema.decodeUnknown(Schema.parseJson(LoomyConfig))(contents).pipe(
      Effect.mapError((cause) => new ConfigInvalid({ path, cause })),
    );
    return parsed;
  });

const loadModule = (path: string): Effect.Effect<LoomyConfig, ConfigLoadFailed | ConfigInvalid> =>
  Effect.gen(function* () {
    const module = yield* Effect.tryPromise({
      // file:// URL rather than a bare path so absolute Windows paths import too
      try: () => import(Bun.pathToFileURL(path).href) as Promise<{ readonly default?: unknown }>,
      catch: (cause) => new ConfigLoadFailed({ path, cause }),
    });
    return yield* decodeConfig(path, module.default);
  });

/**
 * Read and validate the config at `path`. `.json` is read as data; `.ts`/`.js` are
 * imported and their default export decoded.
 *
 * A: LoomyConfig · E: ConfigLoadFailed, ConfigInvalid · R: FileSystem
 */
export const loadConfig = (
  path: string,
): Effect.Effect<LoomyConfig, ConfigLoadFailed | ConfigInvalid, FileSystem.FileSystem> =>
  path.endsWith(".json") ? loadJson(path) : loadModule(path);
