# Effect rules (agent cheat sheet)

Hard rules for loomy engine code. Terse on purpose. API = effect v3.21+.
Each rule: ✅ do / ❌ avoid.

## 1. Errors are values
Domain failure = `Data.TaggedError` subclass on error channel. `_tag` enables match.
✅ `class SpawnError extends Data.TaggedError("SpawnError")<{ skill: string }> {}`
✅ recover: `Effect.catchTag("SpawnError", handler)`
✅ wrap impure: `Effect.try({ try, catch })`, `Effect.tryPromise({ try, catch })`
✅ can't-fail impure: `Effect.sync` / `Effect.promise`
❌ `throw`, rejected promise leaking out, stringly errors, error type w/o `_tag`
❌ raw `try/catch` for sync impure (use `Effect.try`); raw `try/catch` only in `Effect.async`/bridge body
❌ empty-catch "sandbox" w/o real throw surface + log (narrow: error-handling.md)
Note: deliberate degrade-to-value (result parser) is a design choice, not swallowing.

## 2. DI = `Effect.Service`
Service class bundles tag + interface + default Layer.
✅ `class Clock extends Effect.Service<Clock>()("loomy/Clock", { sync: () => ({...}) }) {}`
✅ use: `const c = yield* Clock`  · provide at edge: `Effect.provide(Clock.Default)`
✅ wire deps `Layer.provide`, combine peers `Layer.merge`, build graph once at entry
✅ tests swap in alternate Layer (no mock framework)
❌ hand-pass instance bags, globals, `new Adapter()` inside logic
Keep the agent backend behind an `AgentRuntime` service (swap seam).

## 3. `Effect.gen` for flow, `pipe` for transforms
✅ branchy/sequential → `Effect.gen(function* () { const x = yield* eff; ... })`
✅ linear transform → `eff.pipe(Effect.map(...), Effect.tap(...))`
❌ nested `flatMap` pyramids; mixing gen + deep flatMap same fn

## 4. `Match`, exhaustive
Dispatch / reducers / routing = `Match`, not `switch`.
✅ discriminated unions use `_tag` (locked convention) → `Match.tag`/`Match.tags`; close `Match.exhaustive` (new variant = compile err)
✅ `Match.orElse` only for open input (raw CLI strings)
❌ `switch`, silent `default`

## 5. `Schema` at boundaries
External data (CLI/file/env/skill output) = `unknown` til decoded. Type via `Schema.Schema.Type`.
✅ tolerant (degrade) → `Schema.decodeUnknownEither` + `Either.match`
✅ strict (fail run) → `Schema.decodeUnknown` → ParseError on error channel
✅ JSON → `Schema.parseJson(S)`, not `JSON.parse`
❌ `as Foo` on external data, `typeof` ladders

## 6. Structured concurrency
✅ `Effect.forEach(items, f, { concurrency: 4 })` · `Effect.all({a,b}, { concurrency })`
✅ default seq (1) — state bound on purpose · handle → `Effect.fork`, supervise FiberSet/Map
❌ `Promise.all` over `runPromise`, unjoined/unscoped fibers

## 7. Resources = `Scope`
✅ `Effect.acquireRelease(acquire, release)` consumed via `Effect.scoped` (release runs on interrupt)
✅ use-once → `acquireUseRelease` · cleanup hook → `Effect.ensuring`
❌ `try/finally` around effects, manual close

## 8. Timeout / interrupt
✅ `eff.pipe(Effect.timeout("60 seconds"))`
❌ `setTimeout(() => abort())`, uninterruptible blocking

## 9. Retry / loop = `Schedule`
✅ `Effect.retry(Schedule.exponential("100 millis").pipe(Schedule.compose(Schedule.recurs(3))))`
❌ manual counter loops + sleep

## 10. Config = `Config` module
✅ `yield* Config.number("LOOMY_TIMEOUT_MS").pipe(Config.withDefault(60000))`
❌ `process.env` in logic

## 11. Observability
✅ traced fn → `Effect.fn("runStep")(function* (...) {...})` · span `Effect.withSpan` · log `Effect.log*`
❌ `console.log`; mixing durable event log (JSONL) with ops/debug log

## 12. Run only at edge
`runPromise` / `runSync` / `BunRuntime.runMain` = `src/index.ts` only. Else return effects.
❌ `await Effect.runPromise(...)` inside a helper

## Effect-specific quality
- doc exported effects: success / error / requirements (A/E/R) in one line
- name effects as values; `map` pure, `tap` effectful
- helpers stay pure+sync; push impurity to the boundary (`try`/`tryPromise`)
- siblings: `typescript.md` (TS), `comments.md`, `error-handling.md`, `logging.md`, `testing.md`
