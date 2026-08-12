# Logging & structured logging rules (agent cheat sheet)

Terse. Two streams, never mixed. Effect-based; explicit because logging *is* the
product here ("very good logging" backbone).

## Two streams (do not conflate)
1. DURABLE EVENT LOG — source of truth. immutable past-tense facts as JSONL, one line
   per event, appended to `…/events/run-<id>.jsonl`. state = pure fold over events.
   replayable, mergeable. NOT debug output.
2. OPS / DEBUG LOG — ephemeral. structured lines to stderr, quiet-gated. for operators
   + diagnosis. never the source of truth, never parsed back.
Rule: a fact the system depends on → event log. a message for a human → ops log. never swap.

## Event log
- append-only via the appender service; every event stamped `_tag`, `ts`, `sequence` (monotonic),
  `runId`. (events use `_tag` like all discriminated unions.)
- reads tolerate a corrupt trailing line (crash-safety); the reducer ignores it.
- emit through the `EventLog` service (Layer), never write the file directly from logic.
- derived/human views = projections over events, not extra log writes.

## Ops / debug log
- log via the `log` facade (`log.info` / `log.debug` / `log.warning` / `log.error`)
  from `common/logger` — thin aliases of `Effect.log*`. never `console.*`.
- customize output by swapping `log.layer` (the backend Logger), never by wrapping call sites.
- structured: message + annotations, not string-concatenated context.
  `Effect.annotateLogs({ runId, stepId })` / `Effect.withLogSpan`.
- log levels honored; verbose detail at `Debug`. quiet-gated (env flag) for unattended runs.
- goes to stderr so stdout stays clean for real output/piping.

## Tracing
- top-level effects → `Effect.fn("name")` for a span. annotate with `Effect.annotateCurrentSpan`.
- wrap meaningful units in `Effect.withSpan`; let spans carry timing, don't hand-roll timers.

## Rendering (separate from both)
- terminal UX goes through the `Notifier` seam (`stepStart/stepEnd/toolStart/…`), decoupled
  from execution. renderers consume events/notifications; they don't BE the log.
- color: respect `NO_COLOR` / `FORCE_COLOR` / TTY detection.
- render/notify callbacks sandboxed in try/catch — a render bug must not kill the run.

## Don't
- `console.log` / `console.error` anywhere in engine code.
- put secrets/tokens in either stream (redact; `Config.redacted` for secret config).
- log-and-continue to hide an error (see error-handling.md).
- parse the ops log to recover state — that's what the event log is for.
