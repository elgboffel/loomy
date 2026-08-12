# AGENTS.md — loomy

Operating rules for any agent (human or AI) working in this repo. Read this first,
then the rule cheat sheets in `.agents/rules/`.

This file is the **routing map**: it states the hard rules and points at the
authoritative source for each. When a rule and its source disagree, fix one of them.

## Session start (MANDATORY — do this before anything else, every fresh session)

**This is blocking. It runs even if the user's first message asks a question — do
the checklist first, then answer. Answering first and skipping this is a protocol
failure. Do not rationalize skipping it for speed.**

Your **first action** in a fresh session, before any other tool call or substantive
reply, MUST be:

1. **Enable the `caveman` skill** (terse mode) and keep it active for the whole
   session. Once on, it stays on until the user says "stop caveman". If the skill is
   not installed in the current environment, say so explicitly and continue — do not
   silently skip it.
2. **Read the rule cheat sheets in full** before writing or editing any code:
   `.agents/rules/effect.md`, `.agents/rules/typescript.md`,
   `.agents/rules/comments.md`, `.agents/rules/error-handling.md`,
   `.agents/rules/logging.md`, `.agents/rules/testing.md`.

These rules are **non-negotiable**, not advisory. Once read, you must actively
respect them in every edit — when a rule applies, follow it; if you believe a rule
should be broken, stop and get explicit user sign-off and record the decision in
this file's "Recorded decisions" section first. "I forgot" or "the user asked
something else" are not valid reasons to skip the checklist or violate a rule.

If you reach a point where you're about to write code and have not yet done steps
1–2, stop and do them now.

## Self-review gate (MANDATORY — before declaring any code unit done)

**Blocking. Reading the rules at session start is not enough — you must re-check
your own diff against them before saying a task/slice is done or proposing a commit.**
Reporting violations is not enough either: **fix them in the same pass**, then
re-run the gate.

For every file you wrote or edited, scan the diff and verify each rule cheat sheet:

- **`comments.md`** — JSDoc on *exported* API only; comment WHY not what; delete any
  comment restating the line below it or narrating a block; A/E/R one-liner on exported
  effects; no commented-out code; no stale comments.
- **`typescript.md`** — No `any`/`as`/`!`/`enum`/barrels; `import type` for types;
  `_tag` discriminants; explicit return types on exported fns.
- **`effect.md`** — errors as values; `Match` not `switch`; `Effect.Service` DI;
  `Schema` at boundaries; `Config` not `process.env`; run only at the edge.
- **`error-handling.md`** — typed `_tag` errors carrying `cause`; no swallow/empty
  catch except a documented, deliberate degrade/sandbox.
- **`logging.md`** — `log.*` never `console.*`; durable vs ops streams not mixed.
- **`testing.md`** — behavior not implementation; doubles are Layers not mocks;
  deterministic (no real clock/network/`process.env`).

If a rule genuinely must be broken: stop, get explicit user sign-off, record it under
"Recorded decisions" first (don't just leave the violation). The gate runs even when
the user asked for something else — "the user's request was about X" is not a reason
to skip it.

## What loomy is

A generic **agent-skill workflow orchestrator**. Point it at a file/folder; for each
item run a user-defined sequence of *steps*; each step runs a *skill* with a *tool
policy*, reads prior *handoffs*, emits a structured *result*. Steps can loop back; a
final step captures *learnings*. Metaphor: skills are threads, the workflow is the
cloth, the engine is the loom.

loomy is a **restart of `loom`** (github.com/elgboffel/loom), rebuilt from a minimal
testable core outward. Study loom for patterns; do not port its structure wholesale.

## Hard rules

### Effect-only core
The engine is written in [Effect](https://effect.website). No exceptions without a
decision recorded below.

- **Errors are values, never thrown.** Domain errors are `Data.TaggedError`
  subclasses surfaced on the error channel. No `throw`, no rejected promises leaking
  out of the engine. (This *is* the "result parsing never throws" principle.)
- **Dispatch / reducers / routing use `Match`, not `switch`.** Command dispatch, the
  event reducer, step-status routing — all `Match.value(...).pipe(...)`.
- **DI / composition root uses `Effect.Service`.** Services (`AgentRuntime`,
  `EventLog`, `Notifier`, `EnvConfig`) are Layers, not hand-passed objects.
- **Concurrency uses structured concurrency** — `Effect.all(..., { concurrency })`,
  fibers, `Scope`-managed resources; timeouts/abort via interruption.
- **Bounded loops/retries use `Schedule`.**
- **Entry point** runs via `BunRuntime.runMain`, in `src/index.ts` only.
- Terse do/avoid cheat sheet: `.agents/rules/effect.md` — read before writing engine
  code. Siblings: `typescript.md`, `comments.md`, `error-handling.md`, `logging.md`,
  `testing.md`.

Deferred (don't reach for these yet): `exactOptionalPropertyTypes`.

### Build discipline
- **Build base-up in thin, testable slices.** Each slice depends only on earlier ones
  and lands green (`bun run check` + `bun run test`) before the next starts.
- **Minimal core first.** Prefer the smallest thing that can be tested and built on
  over the complete thing. No speculative abstraction.

### Code structure
- **No barrel files / no re-export-all.** Biome enforces (`noBarrelFile`,
  `noReExportAll` = error). Import from concrete modules.
- **One module per folder** — each module lives in a dir named after it, holding the
  impl + colocated `*.test.ts`. `src/index.ts` is the only root-level exception.
- **No subfolder architecture upfront.** Structure emerges as the engine grows; don't
  pre-create empty layers.
- **Two log streams stay separate:** durable event JSONL (file, source of truth) vs.
  ops/debug logging (stderr, quiet-gated). Never mix them.

### Workflow & git
- **Conventional commits.** `type(scope): summary` (`feat`, `fix`, `chore`, `docs`,
  `refactor`, `test`, …). One logical change per commit.
- **Feature branches + PRs.** No direct work on `main` once a remote exists.
- **`bun run check` must be green before every commit** (Biome + tsc). Husky +
  lint-staged run on commit; don't bypass with `--no-verify`.
- **Tests pass before commit:** `bun run test`.

## Commands

```bash
bun install
bun run check         # biome + tsc — must be green before commit
bun run test          # vitest
bun run loomy help    # run the CLI from source
bun run build:binary  # -> dist/loomy (standalone, Effect-compatible)
```

## Principles to preserve (inherited from loom/smith)

Events are facts, state is derived, projections are views · runtime is an interface,
the agent backend is one adapter · tool policy is a capability boundary enforced at
spawn · result parsing never throws · render callbacks are sandboxed · graceful
degradation between steps · loops are bounded and fingerprinted · resume by replay ·
the three config concerns (env config, workflow recipe, run context) stay separate
behind one composition root.

## Recorded decisions

Rule exceptions and architectural calls, newest first. Every entry needs: what, why,
and who signed off.

- **2026-08-12 — `@effect/cli` adopted; loom's deferral overturned.** The CLI is built
  from `Command`/`Options`/`Args` in `src/cli/cli.ts`; help, version, and unknown-command
  errors are generated by the library. Why: loom deferred it because its CLI arrived
  last, but in loomy the CLI *is* the first slice, so the deferral had no force here.
  Signed off: Johnny.
  Consequences worth knowing:
  - `@effect/platform` was bumped to `^0.97.1` and `@effect/platform-bun` to `^0.91.2`
    to satisfy the peer range.
  - Subcommands come from the user's config, so the tree is built at runtime and
    `--config` must be recovered from raw argv first (`preScanConfigPath`).
  - `@effect/cli` matches builtin flags only before the parent's options, so argv is
    normalised by `hoistBuiltinFlags` — without it `loomy --config x --help` fails as an
    invalid subcommand.
