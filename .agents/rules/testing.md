# Testing rules (agent cheat sheet)

Terse. Runner = Vitest (`bun run test`). Effect tests = `@effect/vitest` (`it.effect`).
The engine is Effect from the first slice, so `@effect/vitest` is in use now.

## What to test
- behavior + contracts, not implementation. assert outputs/effects, not internals.
- every "never throws" boundary gets a degradation test (malformed input →
  documented degrade value, never an escaped throw).
- happy path + each failure/edge branch. one concept per `it`.
- round-trip where there's encode+decode.

## How
- pure fn → plain `it` + `expect`. table cases via `it.each` for parser/validator matrices.
- effectful fn → `it.effect("…", () => Effect.gen(function* () { … }))`. don't
  `runPromise` inside a plain `it` to "get the value".
- assert on error channel: run via `Effect.exit`, assert `Exit.isFailure` + the `_tag`
  (use `Cause`/`Exit` helpers), not try/catch.

## Doubles = Layers, not mocks
- swap a service's `Layer` for a stub impl (`AgentRuntime`, `EventLog`, `Notifier`, `Clock`).
- no `vi.mock`, no monkey-patching. if you need a mock framework, the seam is wrong.
- stub runtime returns canned `StepResult`s; assert events the step emitted.

## Determinism
- no real spawns, network, or wall-clock in unit tests.
- time → `TestClock` (advance manually); randomness/ids → inject via service.
- config → provide a `ConfigProvider` layer, don't touch `process.env`.
- file IO → temp dir + cleanup (`Scope`), or an in-memory `EventLog` layer.

## Hygiene
- deterministic + isolated; no shared mutable state across tests; order-independent.
- fast: unit tests sub-second. heavy/integration clearly separated.
- name: `describe(unitUnderTest)` + `it(observable behavior)`.
- `bun run check` + `bun run test` green before commit.
