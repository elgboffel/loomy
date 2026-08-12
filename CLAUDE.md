# CLAUDE.md

## Rules

Read [`AGENTS.md`](./AGENTS.md) and every cheat sheet in
[`.agents/rules/`](./.agents/rules/) — `effect.md`, `typescript.md`, `comments.md`,
`error-handling.md`, `logging.md`, `testing.md` — in full before writing or editing any
code. They are non-negotiable: follow them in every edit, and get explicit sign-off
before breaking one.

## Stack

Bun + TypeScript, Effect-only core (`effect`, `@effect/platform`,
`@effect/platform-bun`, `@effect/cli`). Vitest + `@effect/vitest`, Biome, Husky.
Bun only — no `node:*` imports, no `@types/node`.

## Architecture

loomy is an agent-skill workflow orchestrator: point it at a file/folder and run a
user-defined sequence of steps per item.

`src/index.ts` is the composition root and the only run site. `src/cli/` parses argv and
resolves a command against the config, delegating to the `CommandRunner` service — the
seam the engine plugs into. `src/config/` discovers `loomy.config.*` (explicit path, else
walking up from cwd) and decodes it with `Schema`. `src/common/logger/` is the ops log
facade. One module per folder with colocated tests.
