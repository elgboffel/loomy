import { FileSystem, Path } from "@effect/platform";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Exit, Layer } from "effect";
import { discoverConfig } from "./config.ts";

const fakeFs = (entries: {
  readonly files: ReadonlyArray<string>;
  readonly directories?: ReadonlyArray<string>;
}): Layer.Layer<FileSystem.FileSystem> => {
  const directories = entries.directories ?? [];
  // narrowing un-typable interop: File.Info is a wide platform record and discovery
  // reads only `type`, so the double supplies just that field
  const info = (type: "File" | "Directory"): FileSystem.File.Info =>
    ({ type }) as FileSystem.File.Info;
  return FileSystem.layerNoop({
    exists: (path) =>
      Effect.succeed(entries.files.includes(String(path)) || directories.includes(String(path))),
    stat: (path) => Effect.succeed(info(directories.includes(String(path)) ? "Directory" : "File")),
  });
};

const withFs = (entries: {
  readonly files: ReadonlyArray<string>;
  readonly directories?: ReadonlyArray<string>;
}): Layer.Layer<FileSystem.FileSystem | Path.Path> => Layer.merge(fakeFs(entries), Path.layer);

/** Absolute form of a cwd-relative path, matching what discovery resolves to. */
const fromCwd = (relative: string): string => `${process.cwd()}/${relative}`;

describe("discoverConfig", () => {
  it.effect("finds a config in the starting directory", () =>
    Effect.gen(function* () {
      const found = yield* discoverConfig({ startDir: "/a/b/c" });
      expect(found).toBe("/a/b/c/loomy.config.ts");
    }).pipe(Effect.provide(withFs({ files: ["/a/b/c/loomy.config.ts"] }))),
  );

  it.effect("prefers .ts over .js and .json in the same directory", () =>
    Effect.gen(function* () {
      const found = yield* discoverConfig({ startDir: "/a" });
      expect(found).toBe("/a/loomy.config.ts");
    }).pipe(
      Effect.provide(
        withFs({
          files: ["/a/loomy.config.json", "/a/loomy.config.js", "/a/loomy.config.ts"],
        }),
      ),
    ),
  );

  it.effect("walks up to a parent directory when the start directory has none", () =>
    Effect.gen(function* () {
      const found = yield* discoverConfig({ startDir: "/a/b/c" });
      expect(found).toBe("/a/loomy.config.json");
    }).pipe(Effect.provide(withFs({ files: ["/a/loomy.config.json"] }))),
  );

  it.effect("fails with ConfigNotFound listing every directory searched", () =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(discoverConfig({ startDir: "/a/b" }));
      expect(Exit.isFailure(exit)).toBe(true);
      const error = yield* Effect.flip(discoverConfig({ startDir: "/a/b" }));
      expect(error._tag).toBe("ConfigNotFound");
      if (error._tag === "ConfigNotFound") {
        expect(error.searched).toEqual(["/a/b", "/a", "/"]);
      }
    }).pipe(Effect.provide(withFs({ files: [] }))),
  );

  it.effect("returns an explicit file path without walking", () =>
    Effect.gen(function* () {
      const found = yield* discoverConfig({
        startDir: "/somewhere/else",
        explicitPath: "/a/custom.config.ts",
      });
      expect(found).toBe("/a/custom.config.ts");
    }).pipe(Effect.provide(withFs({ files: ["/a/custom.config.ts"] }))),
  );

  it.effect("searches an explicit directory but does not walk up from it", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(discoverConfig({ startDir: "/x", explicitPath: "/a/b" }));
      expect(error._tag).toBe("ConfigNotFound");
      if (error._tag === "ConfigNotFound") {
        expect(error.searched).toEqual(["/a/b"]);
      }
    }).pipe(Effect.provide(withFs({ files: ["/a/loomy.config.ts"], directories: ["/a/b"] }))),
  );

  it.effect("resolves a relative explicit file path to an absolute one", () =>
    Effect.gen(function* () {
      const found = yield* discoverConfig({
        startDir: "/x",
        explicitPath: "rel/custom.config.ts",
      });
      expect(found).toBe(fromCwd("rel/custom.config.ts"));
    }).pipe(Effect.provide(withFs({ files: [fromCwd("rel/custom.config.ts")] }))),
  );

  it.effect("resolves a relative start directory to an absolute path", () =>
    Effect.gen(function* () {
      const found = yield* discoverConfig({ startDir: "rel" });
      expect(found).toBe(fromCwd("rel/loomy.config.ts"));
    }).pipe(Effect.provide(withFs({ files: [fromCwd("rel/loomy.config.ts")] }))),
  );

  it.effect("fails with ConfigNotFound when an explicit file does not exist", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        discoverConfig({ startDir: "/x", explicitPath: "/a/missing.ts" }),
      );
      expect(error._tag).toBe("ConfigNotFound");
      if (error._tag === "ConfigNotFound") {
        expect(error.searched).toEqual(["/a/missing.ts"]);
      }
    }).pipe(Effect.provide(withFs({ files: [] }))),
  );
});
