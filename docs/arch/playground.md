---
description: how a playground's session, runner and page fit — the two protocols, the one run, pacing, builds, stand-ins and panels; read before changing src/playground or writing a shell, a transport or a plug-in for it
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, session, runner, host-modules]
---

# The playground

`src/playground/` runs a program under a person's hand. It knows no environment: a shell (`ista dev`,
a page's workers, a test) gives it runners, the time and builds. The product's design is
`docs/work/playground/design.md` until the task is done; this is what the code holds.

```
page ──commands──▶ session ──turns──▶ runner (a thread or a worker; the one thing a stop kills)
     ◀─numbered events──        ◀─what happened──   the program, its host modules, the runtime
```

## Invariants

- **The page holds no state of the run.** Every event carries the whole of what it tells, so a page
  is the fold of the events it heard (`page/projection.ts`), and a second page, a test and an agent
  read the same. What a page keeps is its own: the selection, the panel opened, the source shown.
- **A start and a context are two kinds,** never told apart by a name: a host names its starts
  and a program its contexts, so one name may be both. Each has its own event, carrying its
  waits, and whatever names who ran something (a call, a log, a timer, a context's parent, the
  page's selection) is a ref, `{ start } | { context }` (`protocol/ran-by.ts`).
- **Events are numbered within a session,** `<session>:<n>`. A stream asked from the last id heard
  goes on from it; otherwise it starts with what stands, not resumed. An event telling how a thing
  already stands is not told again, and a clean start drops what a run told.
- **One path for every answer.** A module's result of an asynchronous extern is told to the
  session, never given to the program: the session lets it through (`settle`), as it does a
  person's, so it paces both, and checks both against the call's type by the build's own schemas.
  A synchronous extern can't be held: it runs in its module and is only told, and one nobody
  implements refuses every start.
- **One thing at a time, each once nothing is ready.** The runner applies one turn per admission
  of its paced run and says when it is quiet; the session acts only on a quiet that follows its
  last turn. The clock is the session's: the runner's never moves by itself.
- **A runner serves one run of one build.** A clean start (a start after a run ended, `main` while
  one lives, a build taken, trying again) is a new runner, which loads each host module anew, so a
  stand-in keeps its state in its module and starts clean with no reset of its own.
- **Busy is an unanswered ping,** never silence: an idle runner is silent too.
- **A value crosses as canonical JSON text** and a time as a number of milliseconds, between
  runner, session and page alike: the runner is the one edge that converts from and to the
  runtime's values, times and names (`runner/told.ts`), so nothing above it does.

## Parts

- `build/`: a workspace's program (the language service's, the one owner of the texts) built into
  a bare module, which imports nothing, with its interface: every start, extern and exportable
  public constant. What stops a build is told as diagnostics.
- `session/`: `Session` routes; each part keeps its own record and tells its own events: the
  builds (numbered, last good kept, a new one taken while nothing ran, else offered), what is
  kept of a run (`run/`: its calls, its starts and contexts, its stand-ins), the pace and the
  clock, the event log, the link to the runner. The run itself is one value: none with its
  loaded runner, live, or ended with how. (The statement record is another thing, a stream's
  steps: `protocol/record-protocol.ts`.)
- `runner/`: `runner(channel)` is the same in a thread and a worker. It reads each host module's
  `playground` export, connects the stand-ins, watches the externs and drives the paced run.
  `thread-runner.ts` is its Node host; a page's worker is `playground/web/runner-host.ts`, which
  gives `runner` the import of its bundle's host modules (`ModuleImport`).
- `page/`: the `Transport` a page reaches a session by (in-process here; HTTP and a worker's
  messages are their shells'), `viewOf`, and `panelSessionOf`, the `session` a panel and its
  `report` get. `page-outputs.ts` names what the page's build tells `ista dev`.
- `testing/`: `recordingBase`, `recordingCall` and `recordingSession`, for a plug-in's own tests,
  and fixtures of the record's answers. `testing/fixture/` is the repo's fixture project: a
  program and a mail host with two panels.

A page's shell is outside the package, in the UI workspace (`playground/web/`,
`playground/README.md`): the session in a worker beside the language server, the worker
transport, Monaco, `createPlayground`.

## Where a change goes

- A new fact for the page: an event kind in `protocol/page-events.ts`, told by the part that
  owns it, folded in `page/projection.ts`, keyed in `session/event-log.ts` if it stands.
- A new thing a person does: a command in `Commands`, done in `Session`'s table.
- A new thing a host half does: `Base` (`runner/stand-in.ts`), told through the runner's protocol.
