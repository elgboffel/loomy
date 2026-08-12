/**
 * Config discovery: locate the `loomy.config.*` that governs a run, either from an
 * explicit `--config` path or by walking up from the working directory.
 */

import { FileSystem, Path } from "@effect/platform";
import type { PlatformError } from "@effect/platform/Error";
import { Data, Effect } from "effect";

/** Candidate filenames, highest precedence first. */
export const CONFIG_FILENAMES = [
  "loomy.config.ts",
  "loomy.config.js",
  "loomy.config.json",
] as const;

export class ConfigNotFound extends Data.TaggedError("ConfigNotFound")<{
  readonly searched: ReadonlyArray<string>;
}> {}

export interface DiscoverConfigOptions {
  /** Directory the upward walk starts from — normally the process cwd. */
  readonly startDir: string;
  /** A `--config` file or directory. A directory is searched without walking up. */
  readonly explicitPath?: string | undefined;
}

const firstConfigIn = (
  directory: string,
): Effect.Effect<string | undefined, PlatformError, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    for (const filename of CONFIG_FILENAMES) {
      const candidate = path.join(directory, filename);
      if (yield* fs.exists(candidate)) {
        return candidate;
      }
    }
    return undefined;
  });

const fromExplicitPath = (
  explicitPath: string,
): Effect.Effect<string, ConfigNotFound | PlatformError, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const searched = [explicitPath];
    if (!(yield* fs.exists(explicitPath))) {
      return yield* new ConfigNotFound({ searched });
    }
    const info = yield* fs.stat(explicitPath);
    if (info.type !== "Directory") {
      return explicitPath;
    }
    const found = yield* firstConfigIn(explicitPath);
    return found ?? (yield* new ConfigNotFound({ searched }));
  });

const walkUpFrom = (
  startDir: string,
): Effect.Effect<string, ConfigNotFound | PlatformError, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    const searched: Array<string> = [];
    let directory = startDir;
    for (;;) {
      searched.push(directory);
      const found = yield* firstConfigIn(directory);
      if (found !== undefined) {
        return found;
      }
      const parent = path.dirname(directory);
      if (parent === directory) {
        return yield* new ConfigNotFound({ searched });
      }
      directory = parent;
    }
  });

/**
 * Resolve the config file path for a run.
 *
 * A: absolute path to the config file · E: ConfigNotFound, PlatformError ·
 * R: FileSystem, Path
 */
export const discoverConfig = (
  options: DiscoverConfigOptions,
): Effect.Effect<string, ConfigNotFound | PlatformError, FileSystem.FileSystem | Path.Path> =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    // absolute throughout: loading a `.ts`/`.js` config goes through dynamic import,
    // which rejects relative specifiers
    return options.explicitPath === undefined
      ? yield* walkUpFrom(path.resolve(options.startDir))
      : yield* fromExplicitPath(path.resolve(options.explicitPath));
  });
