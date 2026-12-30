---
description: the runtime's observer interface as it stands once built — what a host that watches a run registers, the one folder of what it hears, what the runtime does with no observer, and what the playground may import of the runtime; read before changing a host's reports, the recorder or the playground's layer
owner: playground
status: active
applies_to: runtime, playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, runtime, observer, encapsulation]
---

# The runtime's observer

Settles E1, E2, E3, E5, E7 and D8 of `research/quality-review.md`.

## Who hears what

Two kinds of host, told apart by one registration:

- **Every host** has `HostBinding.reports`: `logs` and `panicked`, as on `main`.
- **A host that watches** a run gives `HostBinding.observer` too. The playground's runner is the
  only one today; a debugger over another protocol would be the second, with no change below it.

```ts
/** src/runtime/observer/observer.ts */
export interface RunObserver {
  /** An instance committed a segment, or a panic failed one. */
  readonly committed: (commit: Commit) => void;
  /** Where a live run's calls wait now, each time that changed. */
  readonly waiting: (run: RunNamed, waits: readonly Wait[]) => void;
  /** A segment that committed delegated a job. */
  readonly delegated: (delegation: Delegation) => void;
  /** Who listens to a stream of a recording build; asked once a stream, none for no record of it. */
  readonly recording: (of: RunNamed) => ((event: RecordEvent) => void) | undefined;
}
```

- All four are required: an observer hears a run whole, so no reader asks which part is there.
- With an observer, log records, delegations and a host's calls carry their `Site`. `sited` goes:
  asking for sites is what observing is.
- `HostBinding.sited`, `HostBinding.recording` and `HostReports.committed`, `waiting` and
  `delegated` go. `traced` stays: a build's side runs use it, no observer does.

## One folder: `src/runtime/observer/`

Types, and the pure functions that build or read them. Nothing in it names a run, a frame's object
or a table of the run.

| File | Holds |
|---|---|
| `observer.ts` | `RunObserver`, `Commit` |
| `runs.ts` | `RunNamed` |
| `sites.ts` | `Site`, `siteOf`, `siteAt` |
| `traces.ts` | `TraceLine`, `frameLine`, `traceLines` |
| `waits.ts` | `Wait`, `WaitCause` |
| `jobs.ts` | `JobLink`, `Delegation` |
| `calls-ran.ts` | `CallRan` |
| `record.ts` | `RecordEvent`, `Shown`, `ShownByKind`, `CutText`, `withParts` |

- **Direction:** `runtime/run`, `runtime/host` and `runtime/natives` import it. It imports only
  `foundation`, `definition` and `runtime/instance-state.ts`, whose `InstanceEnd` moves in from
  `run/instances/` so that file too names nothing of the run.
- **No re-export.** Each type is declared here once; its importers follow.

## Two shapes made one

- **Whose code:** `Site.whose: CodeOwner` replaces `library?: true`; a build's files say `whose` too.
- **Which run:** a log record and a live run's waits say `by: RunNamed`. `ista run` still prints
  `"instance"` on a log line, written from `by`.

## Nothing is done unobserved

| Work | Where it stands |
|---|---|
| Steps of the program's own, calls begun and returned in a segment | one object, `run/segment-told.ts`, that a run has only with an observer |
| The recorder | `run.recorder?`, there only where a stream of a recording build is listened to; its methods check nothing |
| A site | read where it is told, only with an observer |
| A run's own waits | read at a commit or a change, only with an observer |

One idiom for "nobody listens": the value is absent, and a caller writes `?.`. The code a recording
build emits writes `rec?.` as well.

**What stays in every run, on purpose:**

- `_delegated` and `_jobBegan` (`std:runtime`): a job's context learns its parent by them.
- `awaitsJob` in a snapshot: another runtime may read the snapshot back and tell the wait.
- A statement's start and a written call in the checker's flow: the checker doesn't know which build
  it checks for.

## What a log record's fields are

The JSON they are today: `log.write` takes JSON, so no value reaches the runtime, and a test may
mock it. The playground reads the values themselves off the record instead: the person's
`log.info(…)` is a call the record tells with its inputs (`design-session.md`, "The logs' values").

## What the playground may import

`dependency-layers.mjs` lists, in place of `runtime`:

- `runtime/observer`: any part of the playground, types and its pure functions.
- For the runner alone: `runtime/program`, `runtime/host/entries/paced-run`, `runtime/host/boundary`,
  `runtime/clock`, `runtime/random-draws`, `runtime/refusal`, `runtime/instance-state`, and
  `runtime/host/binding`.

An import of `runtime/run/**` or `runtime/natives/**` from the playground fails lint. A rule that the
session and the page import `runtime/observer` alone is written beside the layer's.

The runner converts what the runtime says as text or as values: a failure's trace is sent as
`TraceLine[]`, never as text for the session to read.

## Rejected

- **Moving the types alone** (the review's smaller fix): the imports get clean, five switches and the
  unobserved work stay.
- **DAP or CDP as the seam here:** both name a paused program. Nothing pauses inside a segment, and
  waiting, answering and the clock have no message in either. An adapter over this interface can
  speak DAP later.

## Measured before and after

Instructions retired per unit, against `main` (`0960a86ece`), median of five:

| | Before | At most |
|---|---|---|
| await on a timer | +1.3% | +0.3% |
| await of a plain async call | +1.3% | +0.3% |
| commit | +1.3% | +0.3% |
| native call | +0.8% | +0.3% |

P4a's script measures it, both builds in one run; a row still over its limit names the line that
costs it, and the lead rules.
