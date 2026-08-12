import { FileSystem } from "@effect/platform";
import { describe, expect, it } from "@effect/vitest";
import { Effect, type Layer } from "effect";
import { defineConfig } from "./define.ts";
import { decodeConfig, loadConfig } from "./load.ts";

const validConfig = {
  commands: {
    greet: { description: "say hello", run: "echo hi" },
  },
};

const fsReturning = (read: Effect.Effect<string, never>): Layer.Layer<FileSystem.FileSystem> =>
  FileSystem.layerNoop({ readFileString: () => read });

describe("decodeConfig", () => {
  it.effect("accepts a config with commands", () =>
    Effect.gen(function* () {
      const config = yield* decodeConfig("/a/loomy.config.ts", validConfig);
      expect(Object.keys(config.commands)).toEqual(["greet"]);
      expect(config.commands.greet?.description).toBe("say hello");
    }),
  );

  it.effect("preserves unknown keys on a command as opaque payload", () =>
    Effect.gen(function* () {
      const config = yield* decodeConfig("/a/loomy.config.ts", validConfig);
      expect(config.commands.greet?.run).toBe("echo hi");
    }),
  );

  it.effect("accepts a config with no commands defined", () =>
    Effect.gen(function* () {
      const config = yield* decodeConfig("/a/loomy.config.ts", { commands: {} });
      expect(Object.keys(config.commands)).toEqual([]);
    }),
  );

  it.effect("fails with ConfigInvalid when commands is missing", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(decodeConfig("/a/loomy.config.ts", {}));
      expect(error._tag).toBe("ConfigInvalid");
      expect(error.path).toBe("/a/loomy.config.ts");
    }),
  );

  it.effect("fails with ConfigInvalid when commands is not an object", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(decodeConfig("/a/loomy.config.ts", { commands: "nope" }));
      expect(error._tag).toBe("ConfigInvalid");
    }),
  );

  it.effect("fails with ConfigInvalid when a command description is not a string", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        decodeConfig("/a/loomy.config.ts", { commands: { greet: { description: 7 } } }),
      );
      expect(error._tag).toBe("ConfigInvalid");
    }),
  );
});

describe("loadConfig", () => {
  it.effect("decodes a .json config read from disk", () =>
    Effect.gen(function* () {
      const config = yield* loadConfig("/a/loomy.config.json");
      expect(config.commands.greet?.description).toBe("say hello");
    }).pipe(Effect.provide(fsReturning(Effect.succeed(JSON.stringify(validConfig))))),
  );

  it.effect("fails with ConfigInvalid on malformed JSON", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(loadConfig("/a/loomy.config.json"));
      expect(error._tag).toBe("ConfigInvalid");
    }).pipe(Effect.provide(fsReturning(Effect.succeed("{ not json")))),
  );

  it.effect("fails with ConfigLoadFailed when the file cannot be read", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(loadConfig("/a/loomy.config.json"));
      expect(error._tag).toBe("ConfigLoadFailed");
      expect(error.path).toBe("/a/loomy.config.json");
    }).pipe(Effect.provide(FileSystem.layerNoop({}))),
  );
});

describe("defineConfig", () => {
  it("returns the config it was given", () => {
    const config = defineConfig({ commands: { greet: { description: "hi" } } });
    expect(config.commands.greet?.description).toBe("hi");
  });
});
