# TypeScript rules (agent cheat sheet)

Consensus "good TS" for loomy. Terse. tsconfig already: `strict`,
`noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `isolatedModules`. Don't weaken it.

## Types & safety
- no `any`. external/unknown input = `unknown`, then narrow or decode (Schema).
- catch clause var = `unknown` (don't type it `any`/`Error`); narrow before use.
- no `as` casts on real data. allowed only: `as const`, narrowing un-typable interop (+ comment).
  prefer `satisfies` over `as` to check shape while keeping inference.
- no `!` non-null assertion. narrow with guard / early return / `??`.
- no `@ts-ignore`. if unavoidable use `@ts-expect-error` + reason comment.
- model absence explicitly: `T | undefined` / `T | null`, not `!` later.
- `noUncheckedIndexedAccess` on → `arr[i]` is `T | undefined`; handle it.

## Modeling
- no `enum`. use a `const` object `as const` + derived union type:
  `const STATUS = { COMPLETED: "completed", FAILED: "failed" } as const;`
  `type Status = (typeof STATUS)[keyof typeof STATUS];`
  (gives runtime values + the literal union; in engine code Schema literals derive the type.)
- discriminated unions: discriminant field is always `_tag` (matches Effect
  `Data.TaggedError` / `Schema.TaggedStruct` / `Match.tag`). never `kind`/`type`/`tag`.
  exhaustive handling via Effect `Match.exhaustive` (or `never` check in plain TS).
- `readonly` by default: `readonly` fields, `ReadonlyArray<T>`, `readonly [a, b]`.
- `type` for unions/functions/mapped; `interface` only for extendable object contracts.
- derive, don't duplicate: `keyof`, `typeof`, `Pick`/`Omit`/`Parameters`, indexed access.
- name things by domain meaning, not primitive (`type RunId = string` via branded type if it matters).
- naming: `SCREAMING_SNAKE_CASE` for module-level constants (`RESULT_START`, `DEFAULT_TIMEOUT_MS`);
  `PascalCase` for types/schemas/services/classes; `camelCase` for vars/functions.

## Comments & JSDoc
Moved to its own cheat sheet: `.agents/rules/comments.md`. Read it for comment + JSDoc rules.

## Functions & API
- explicit return types on exported functions (stops inference drift, faster checks).
- accept wide (`ReadonlyArray`, `Iterable`), return narrow/concrete.
- no boolean-trap params; prefer options object when >1 flag.
- no overloads if a union/generic does it.

## Modules
- **bun only — no `node:*` imports.** use the Bun API (`Bun.pathToFileURL`, `Bun.file`,
  `Bun.argv`, …) or an Effect platform service (`FileSystem`, `Path` from
  `@effect/platform`) instead. `@types/node` is not a dependency; tsconfig `types` is
  `["bun"]`. the `process` global is allowed (bun implements it natively; there is no
  Bun equivalent for `cwd`/`exitCode`) — but prefer a platform service where one exists.
- no barrels / no `export *` (Biome enforces). import from concrete files.
- `import type { … }` for type-only (verbatimModuleSyntax requires it).
- named exports; avoid default exports.
- explicit `.ts` extensions on relative imports (bun-native, no bundler resolution). never `.js`.
- one module per folder: each module lives in its own dir named after it, holding the
  impl + colocated `*.test.ts`. e.g. `src/common/logger/{logger.ts,logger.test.ts}`,
  `src/config/{config.ts,config.test.ts}`. entry point `src/index.ts` is the only
  root-level exception. dir grows siblings (helpers, types) as the module deepens;
  no flat `src/*.ts` dumping ground.

## Avoid
- `Function`, `Object`, `{}` as types. use precise shape or `unknown`.
- `namespace` (use ES modules).
- `enum` (use a `const` object `as const` + derived union, see above).
- mutating params; mutable module-level state.
- non-null `!`, double-cast `x as unknown as T`.
