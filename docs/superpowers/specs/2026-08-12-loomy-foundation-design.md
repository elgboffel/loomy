# loomy foundation — design

Date: 2026-08-12
Status: approved

## Goal

Stand up the smallest testable core of loomy: a Bun + TypeScript CLI, installable and
runnable as `loomy <command>`, that resolves a `loomy.config.ts` and dispatches the
named command against it. No orchestration engine yet — this slice exists so later
slices have a config surface and a command surface to attach to.

loomy is a restart of `loom` (github.com/elgboffel/loom). Patterns are inherited;
structure is rebuilt minimal-first.

## Scope

In:
- Bun + TypeScript project skeleton, Biome, Vitest, Husky/lint-staged.
- Config discovery (explicit path, or upward walk from cwd) and schema-checked load.
- Command dispatch for config-defined commands, plus `help` and `version`.
- Ops log facade over `Effect.log*`.

Out (later slices): the step/skill/workflow engine, durable event log, `Notifier`
rendering, agent runtime adapter, `@effect/cli`.

## Architecture

Layout follows the one-module-per-folder rule; `src/index.ts` is the only root-level file.

```
src/
  index.ts                                    BunRuntime.runMain — the only run site
  cli/{cli.ts,cli.test.ts}                    argv → Match dispatch
  config/
    config.ts + config.test.ts                discovery walk
    load.ts   + load.test.ts                  read + decode
    schema.ts                                 the config Schema and its inferred type
    define.ts                                 defineConfig, dependency-free
  common/logger/{logger.ts,logger.test.ts}    log.* facade over Effect.log*
```

The `config` folder grew siblings during implementation rather than staying a single
file. `schema.ts` and `define.ts` are split out for a hard reason, not tidiness: a
user's `loomy.config.ts` imports `defineConfig`, and that file is imported at runtime
from the user's project — including under the compiled binary, where loomy's own
`node_modules` are not resolvable. `define.ts` therefore type-imports only, so it
erases to zero runtime dependencies. Folding it back into `load.ts` (which imports
`@effect/platform`) breaks every `.ts` config under the binary.

### Config discovery

Resolution order:
1. `--config <path>` — a file, or a directory (directory means "look here only, no walk").
2. Otherwise start at cwd and walk up parent directories until a config is found or the
   filesystem root is reached.

Per directory, first match wins: `loomy.config.ts`, `loomy.config.js`, `loomy.config.json`.

The walk runs on `FileSystem` and `Path` from `@effect/platform`. `BunContext.layer` is
provided only at `src/index.ts`, so discovery tests swap in a stub `FileSystem` Layer
rather than touching disk.

Discovery resolves every path to an absolute one before returning. Dynamic `import()`
rejects relative specifiers, so a relative `--config` or cwd would otherwise fail at load
time rather than at discovery time.

### Config load

The config file is evaluated via dynamic `import()` wrapped in `Effect.tryPromise`
(`.json` goes through `Schema.parseJson`). The imported value is `unknown` until decoded
with `Schema.decodeUnknown` — strict, failing the run. This is our own config file, not
third-party output, so there is nothing to degrade toward.

The exported `defineConfig()` helper is a typed identity function over the schema's
inferred type, giving config authors completion without a hand-maintained interface.

Command shape stays deliberately open for this slice: a command carries a
`description` and an opaque payload. Dispatch validates that the command *exists* and
hands the entry to a handler without interpreting its contents — the engine defines
those semantics in a later slice.

### Dispatch

Built on `@effect/cli`. Each config command becomes a subcommand carrying a repeated
text `Args` for pass-through, so help, version, argument validation, and unknown-command
errors are generated rather than hand-written.

Because subcommands come from the user's config, the tree is built at runtime, which
forces two small pieces of argv handling ahead of the parser:

- `preScanConfigPath` recovers `--config` from raw argv — the config names the
  subcommands, so it must load before the command tree exists. `--config` is *also* a
  declared Option, so it stays validated and documented.
- `hoistBuiltinFlags` moves `--help`/`--version` to the front. `@effect/cli` matches
  builtin flags only before the parent command's options, so `loomy --config x --help`
  would otherwise fail as an invalid subcommand.

Handlers delegate to a `CommandRunner` service (`src/cli/runner/`) rather than acting
inline. That is the seam the engine slice replaces, and it lets tests assert on what a
command resolved to via a stub Layer instead of scraping terminal output.

### Errors

One `Data.TaggedError` per failure mode, each carrying `cause` where one exists:

- `ConfigNotFound { searched: ReadonlyArray<string> }`
- `ConfigLoadFailed { path: string; cause: unknown }`
- `ConfigInvalid { path: string; cause: unknown }`

Unknown commands and malformed arguments are `@effect/cli`'s `ValidationError`, which the
library renders to the terminal itself. `src/index.ts` therefore sets the exit code for
those without logging a second message, and renders the config errors above. `process.exit`
appears nowhere else.

### Logging

`src/common/logger` exports a `log.*` facade (thin aliases of `Effect.log*`) writing
structured lines to stderr, keeping stdout clean for real output. `console.*` is banned.
The durable event log belongs to a later slice and stays separate from this stream.

`logLayer` removes both `Logger.defaultLogger` and `Logger.prettyLoggerDefault` before
adding the logfmt logger. `BunRuntime` installs the pretty one, so replacing only
`defaultLogger` leaves it in place and every line prints twice.

## Distribution

`package.json` declares `"bin": { "loomy": "./src/index.ts" }` with a
`#!/usr/bin/env bun` shebang, so `bun link` and `bun install -g` both yield a working
`loomy` on PATH with no build step. `bun run build:binary` compiles a standalone
`dist/loomy` via `bun build --compile` for distribution without a Bun install.

## Testing

Vitest with `@effect/vitest` (`it.effect`). Doubles are Layers, never `vi.mock`.

- `config`: found at cwd; found N levels up; not found anywhere (asserts the searched
  list); explicit file path; explicit directory path does not walk; invalid shape fails
  with `ConfigInvalid`; unparseable module fails with `ConfigLoadFailed`.
- `cli`: a config-defined command resolves; trailing arguments forward untouched;
  unknown command fails without invoking the runner; `--help` invokes no command; an
  empty config still builds. `preScanConfigPath` and `hoistBuiltinFlags` are tested
  directly as pure functions.
- `logger`: writes to the ops stream, not stdout.

CLI tests assert through a stub `CommandRunner` Layer that records invocations, rather
than capturing rendered terminal output.

Assertions on failures run through `Effect.exit` and check `_tag`, not `try/catch`.

## Verification

`bun run check` (Biome + tsc) and `bun run test` green, plus `bun run loomy help` and a
config-defined command executing end to end against a fixture config.

## Known rough edges

- A `ConfigInvalid` message prints the raw Schema `ParseError` tree, which logfmt
  escapes onto one line. Readable but ugly; wants a `TreeFormatter` pass at the render
  boundary.
- `loomy <command> --help` shows the root help rather than that command's help, because
  builtin flags are hoisted ahead of the subcommand. Per-command help needs the hoist to
  become subcommand-aware.
- Commands are resolved, not executed. `run` in a config is carried as opaque payload
  and ignored until the engine slice lands.
- Example configs import `defineConfig` by relative path. Real users need the package
  installed so `import { defineConfig } from "@elgboffel/loomy"` resolves — that needs
  an `exports` map, which arrives when the package is published.

## Open items

- The `caveman` skill mandated by `AGENTS.md` session-start is not installed in the
  current environment.
