# Error handling rules (agent cheat sheet)

Terse. Effect-based but the discipline is explicit because it's load-bearing
(loomy principle: "result parsing never throws"). Pairs with `.agents/rules/effect.md` §1.

## Model
- every domain failure = `Data.TaggedError` subclass on the error channel. discriminant `_tag`.
  `class SpawnError extends Data.TaggedError("SpawnError")<{ skill: string; cause: unknown }> {}`
- error type carries data needed to handle/report it (ids, paths, cause) — not just a string.
- the A/E/R signature is the contract: list error types in the `E` channel, don't hide them.
- one error type per failure mode; don't reuse a generic `AppError` for everything.

## Boundaries (impure code)
- sync throw → `Effect.try({ try, catch })`. async reject → `Effect.tryPromise({ try, catch })`.
  `catch` maps the raw thrown value into a typed error. always provide `catch`.
- genuinely can't-fail impure → `Effect.sync` / `Effect.promise` (rare; be sure).
- preserve the original in a `cause` field; don't stringify-and-discard.

## Recovery
- recover by tag: `Effect.catchTag` / `Effect.catchTags`. handle the cases you can.
- exhaustive: handle each `_tag` or deliberately re-surface; no catch-all that swallows.
- `Effect.catchAll` only at a boundary where you truly handle every failure.
- fallback value → `Effect.orElse` / `Effect.orElseSucceed`. retry → `Schedule` (effect.md §9).

## Degrade vs fail (the key distinction)
- DEGRADE (return a value) only where the design says so: malformed skill output →
  synthetic `failed` `StepResult` (`syntheticFailed`); non-critical step failure → non-blocking.
  this is a deliberate, documented value, not a swallow.
- FAIL (error channel) for everything else: let it propagate, typed, to a handler.
- never empty catch / `try{}catch{}`-and-ignore / log-and-continue-silently.
- impure sync that throws → `Effect.try`, not raw `try/catch` (effect.md §1). raw
  `try/catch` only inside an `Effect.async`/imperative bridge body.

## "sandbox" exception is narrow
Empty-catch sandbox legit only if ALL hold:
1. wraps a user/3rd-party callback (render/notify, e.g. `onToolActivity`), not our logic;
2. real throw surface — our tag-checks/field-reads/string-concat can't throw, so no guard (delete it);
3. catch logs (logging.md), never silent swallow.
any fail → no sandbox: drop it, or `Effect.try` (impure sync), or let it propagate typed.

## Defects vs expected errors
- expected/recoverable → typed error channel.
- bugs/impossible states → defects (`Effect.die` / thrown in pure code is a defect);
  don't model them as recoverable errors. surface via `Cause`, don't catch routinely.

## Interruption / resources
- cleanup must run on failure AND interruption → `Effect.acquireRelease` / `ensuring`,
  not `try/finally`. timeouts produce failures, not leaks (effect.md §7–8).

## Reporting
- render/notify failures via the `Notifier` seam + ops log (logging.md); never `console.error`.
- render callbacks are sandboxed — a reporting bug must not kill the run.
