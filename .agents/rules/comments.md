# Comments & JSDoc rules (agent cheat sheet)

Terse. How to comment loomy code. Pairs with `typescript.md` (TS) and
`effect.md` (A/E/R on effects).

## Default: no comment
Code says WHAT. Name + types + structure carry it. Comment only to add what code
can't. Need a comment to explain WHAT a line does → rename/extract instead.

## When to comment (the legit triggers)
- WHY a non-obvious choice / tradeoff was made.
- invariant / precondition / assumption a caller must honor.
- workaround → link the issue/spec/cause.
- deliberate surprise (perf hack, ordering dependency, degrade-to-value).

## Prose
- precise + terse. loose grammar ok (drop articles/filler). short > grammatical.
- a comment must add info the code doesn't already carry — no restating the next
  line, no narrating a block (restructure or name it instead).
- example: ❌ `// loop over steps` / ✅ `// reverse: last writer wins on dup ids`

## JSDoc
- exported/public API only; skip obvious internals.
- don't repeat types (`@param {string}`) — TS has them. describe meaning, units, invariants.
- no `@throws` — loomy errors are values; document failures in the A/E/R `E` channel.
- exported effect → A/E/R one-liner: `A: <ok> · E: <tagged errs> · R: <services>`. source: `effect.md`.
- module-level `/** … */` for a non-obvious file's purpose.

## Markers & rot
- `TODO`/`FIXME` only with context (what + why/issue ref); else delete.
- no commented-out code. git remembers.
- stale comment worse than none: update on change or remove.
