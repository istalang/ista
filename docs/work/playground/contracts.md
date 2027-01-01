---
description: what two or more phases of the playground task share — the two protocols, a panel module's shape, the toolchain entries, folders and shared files, each with the phase that owns it — read before building any phase after P0, and before asking for a contract change
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, contracts, plan]
---

# Playground: shared contracts

What crosses between the parts of a playground, as it is now: the TypeScript is in the module
named, and this says what it means. The session's types and the reasons for them are
`design-session.md`. A change is asked of the lead. §1, §5 and §6 still name the phase that built
each surface (`plan-built.md`).

## 1. Folders and shared files

| Surface | Owner | Others |
| --- | --- | --- |
| `src/playground/protocol/` (both protocols, the answers of `steps` and `variables` included: types, but for how an answer is read and a refusal written, and what both sides agree on, `agreed.ts`); it imports nothing of `history/`, `session/` or `page/` | P1c | import |
| `src/playground/record/`: the ring a stream's statement record is kept in, on both sides of the runner (§4) | P4b | the session and the runner |
| `src/playground/session/` | P1c | P4b adds `session/record/` |
| `src/playground/runner/`: the runner, and its worker-thread host (a Node-only module) | P1c | P2b imports the thread's; P2c writes the web worker's only |
| `src/playground/page/`: the `Transport` type, the one projection of events into what `session` shows, the in-process transport | P1c | P2a binds it to React; P2b's test client and the lead's end-to-end use it |
| `src/playground/testing/`: the recording `base` and `session`; one fixture plug-in with a panel | P1c | P2b, P2c, the lead |
| `editor/lsp` on the files seam | P1e | P2c adds ranged edits, its first commits |
| The files seam, `project/project-files.ts` | P1e | P1a codes against its new shape (§5), not today's |
| `dependency-layers.mjs`, package exports, `tsconfig.declarations.json` | P1a | add own lines |
| `playground/` workspace: package, tsconfig, bundler, test setup, root wiring | P1d | add own folders |
| `playground/kit/`, `playground/frame/`, `playground/panels/` | P2a | import |
| `playground/web/` (workers, Monaco, `createPlayground`) | P2c | — |
| `src/cli/commands/dev/` (server, watch, panel bundling) | P2b | — |
| `examples/orm/library/host/` | P3 | — |
| `definition/` debug information, `codegen/` hooks | P4a, but for the mark of written code (§5), P1b's | P4b reads the stream |

- The playground layer sits below `cli` and above `hosting`, `live`, `runtime`, `project` and
  `editor/language-service`. The workspace imports the package by its exports only. Its tests may also import the root's `test/` kits, as the examples' do.
- Package exports: `/compiler`, `/interface` (P1a; `/language-service` dropped after the merge review, no importer); `/language-server`
  (`serveLanguage`, `servedProjects`, `memoryFiles`; P1e); `/playground` (session, runner,
  page; no Node built-in, so a browser bundles it), `/playground/node` (the runner's
  worker-thread host), `/playground/testing` (P1c); `/playground/kit` is the workspace's (P2a).
- **Build order,** wired by P1d: the package builds; the workspace builds on its exports; its
  output is built straight into `dist/playground-page/`, where `/playground/kit` points.
- A package entry naming units of several modules is one barrel file for that entry (the
  human's ruling), the only barrels in the repo: each is excepted from `noBarrelFile` in
  `biome.jsonc` with that reason, and nothing inside the package imports through one.
- Owners are stated here only; `plan.md` cites them.

## 2. Session ↔ runner (`src/playground/protocol/runner/`)

Program values cross as canonical JSON text, and a time as a number of milliseconds, in both
protocols: the runner alone converts from and to the runtime's, a failure's trace text into its
lines too. The statement record is the one exception (§4). The session asks, numbered; the runner
tells.

**Who ran something is a tagged ref,** `RanBy = { start: name } | { context: name } | { job: { context, number, attempt } }`,
in both protocols, wherever a call, a log, a timer, a wait, a stream of the record, a context's
parent or the page's selection names one: a start and a context may bear one name (`main` calling
into a context `main`), so a bare name never says which. A job is an attempt of what a context
delegated (`design-next.md`, A job's work): its own in everything told, on its context's track
(`trackOf`) for whoever draws, names or steps it.

| Ask (`Turn`, `Ask`) | Meaning |
| --- | --- |
| `load { program, interface, hosts, now, stepsKept }` | the built module and each host module's address; how many steps of a stream of the record the session keeps, which the runner keeps too (§4); answered by `loaded` |
| `start { name, function, arguments }` | start `main` or a start, under a name |
| `call { id, context, function, arguments, makes? }` | call into a running context, or into one the call makes |
| `settle { call, outcome }` | **the only way an answer reaches the program**, a module's or a person's |
| `fire { timer { of, at }, now }` | let the timers of one start or context due by one instant through: an instant fires, never one timer of several of it, or a `select` would decide as no clock could |
| `time { now }` | move the clock |
| `serve { name }` | keep contexts running with no live code of the program's |
| `command { standIn, command, id }` | a panel's command; answered by `commanded { id, result }` |
| `ping` | answered `pong` at once; no answer means the thread is busy |

| Told | Meaning |
| --- | --- |
| `loaded { standIns, implementers, unanswered, refusals }` | panels and summaries; sync externs nobody implements; `connect`s that threw |
| `published`, `needsPerson`, `commanded` | a stand-in's state, its wait for the person, a command's answer |
| `requested { standIn, request }` | a stand-in's host half asks a start or a call of the program: a `Turn` of that kind but for what the session alone gives one (`AppRequest`, derived from `Turn`) |
| `called { call, key, arguments, by, site, authorSite, waits, fills }` | an external call; `by` is who made it, a job where a job's live code did, and `authorSite` the author's own line that led to it; `fills` is the id of the future it fills in the run of `by`, which a wait on it and the record name it by |
| `described { call, words }`, `held { call }`, `withdrawn { call }` | a stand-in's words; a call left for the person; a call nobody waits for any more |
| `answered { call, outcome }` | a module's result, **not yet let through**: the session settles it |
| `committed { instance, parent, own, state, waits, calls, open }` | a context's commit, `parent` a ref, the job itself where a job's live code made it; `own: false` is bookkeeping; `calls` each call into it that began (by its function) or returned (with its value) in the segment, `open` how many still run; `state` `panicked` or `terminated` is a `Failure` |
| `waiting { of, waits }` | where the calls of live code wait, a start's own or a job's (a context's are in its commits): a `WaitTold`, the runtime's `Wait` with a timer's time a number. A wait on a timer or a call carries its `future`, and any wait the `frame` of the call it stands in, in its run's record (§4) |
| `served { job, life }` | a job's attempt began, `{ began, by }` the start serving it, or is over, `{ ended, how }`: `returned` what it was delegated for, `{ failed }` with the failure where its own code panicked, which fails the run serving it next, or `stopped`, let go of unanswered or its start ended |
| `logged`, `ended { start, end }` | logs, each `by` a ref; how a start ended: `finished` with its value, `failed` (a `Failure`), `unsettled` (a context's panic is its commit) |
| `returned { id, end }` | how a call into a context the session made ended |
| `recorded { of, events }` | the statement record (§4): what the runs of `of` (a ref) told since it was last told, the runtime's events as they are, always before anything else told after them |
| `recordStands { of, state }` | a stream of the record as it stands, whole, in place of the events since it was last told: its runs told more than is kept before they could be told (§4) |
| `quiet { after, running }` | nothing is ready; `after` is the last ask applied. The timers that wait are not told: the session reads them off what stands awaited (§7.2) |

- An outcome is a value, the expected failure (a value of the call's `Err`), or a crash.
- **A failure is declared once:** `Failure { message, trace: TraceLine[] }` (`runner-told.ts`), the
  lines innermost first, each a frame with its `Site` or text; empty for a failure no code ran to
  (a start or a call refused). The runner reads the trace's text; nothing after it does.
- "Nothing else can happen" is: `quiet.after` is the last ask sent, no call open, no stand-in
  needing the person. Only then may play move the clock.
- A runner is `{ send, receive, kill }`: one over a worker thread, one over a web worker. Host modules reach it as addresses (a `blob:` address does not load in a thread).

## 3. Page ↔ session (`src/playground/protocol/page-commands.ts`, `page-events.ts`, `awaited.ts`, `ran-by.ts`)

- First message `hello { protocol, session, resumed }`. `resumed: false` drops what the page holds;
  a `protocol` other than the page's `protocolVersion` (`protocol/agreed.ts`, 4) is not read: the
  page loads again, once. The version goes up at each change a page or a session of the version
  before would misread.
- Events are numbered `<session>:<n>`; a stream is reopened with `after`. A command carries the
  session; a wrong one is refused (409 locally).
- `Transport` is `{ send(command): Promise<answer>, events(after, heard), close() }`. Three
  exist: in-process, HTTP (127.0.0.1, the token first in the path, events as a stream, commands
  as posts), a worker's messages.
- The projection, `viewOf(transport)`, is the only code that turns events into the `session` of
  `design.md` §4.2 and the frame's view. `usePlayground(view)` binds a view to React and
  adds nothing: a page's entry makes the view and closes it, never a component, since making one
  opens the event stream.
- A transport that can lose its session (HTTP's; never a session in the page's own process or
  worker) calls `events`' third argument, `lost`, each time a stream is, and goes on trying by
  itself, less often the longer the server stays away; the next hello says it is back. The view
  holds it as `Viewed.lost`, and `view.retry()` (`Transport.retry`) tries now. The frame says it,
  takes nothing but Try now while it lasts, and says once that it is connected again.
- A place in the code a page goes to is a `SourceLine` (`module`, `line`, `column`): what
  `view.openSource` takes and `Viewed.source` holds. A `Site` is one; a build's error, which is in
  no function, is one too.
- The language server speaks on a channel of its own. In the web a build is asked with the
  document version it is of, so it is ordered against edits in flight.

| Command | Meaning |
| --- | --- |
| `start`, `call` | as the runner's, by name; `start` is answered `{ ran: RanBy }`, what it began: `{ start }` for live code, `{ context }` for a function that runs in a context (§7.2) |
| `breakpoint`, `breakpoints`, `built` | §7.6 |
| `answer { call, outcome }` | a person's answer to a held call |
| `play { from? }`, `pause`, `step` | pacing; `step` while playing pauses first, and lets exactly one through; `play` from a place looked at goes to the next hit after it (§7.6) |
| `stepTo { way, of, from?, paths }` | a debugger's step: `way` is `back`, `over`, `into`, `out` within the stream of `of`, or `context`, the next line another runs (a line of a path `paths` hides does not count: a wait resumed on its line to wait again is passed over); `from` a `Place { moment, step? }`, `paths` the `PathsShown { shown, hidden }` a person ticked (prefixes of module paths, the nearest said deciding; `protocol/seen/paths-shown.ts`), which says the lines an into stops at. It pauses the program. Answered `{ place, short?, call? }`: at once where what already ran holds the place, else once the run came to it, paused there. `short` says why it came to none, `place` then the newest of `of`: `person` (what it steps waits for the person: by its own waits where nothing else among them can come, through the contexts it awaits for any call open for the person, even beside a timer; `call` names that call), `nothing` (nothing is left to let through), `left` (the person did something else to the pace). `context`, where `of` is held back so by another's call, stands where that one waits, nothing run. `back` from the first line is refused |
| `places { after, paths }` | every place there is to look at (§7.3): `{ stretches }`, each `{ moment, places, ran }`, `moment` the first of its stretch, `places` in order, `ran` whether it began a line; those of the stretches that a moment after the one numbered `after` is of, all with −1. The lines of a path only where `paths` shows it |
| `clock { by \| to \| timer }` | move the clock by hand |
| `build { version? }` | both shells, and the only way a build is made after the first: build the program's texts as they stand. Refused while a run lives. `version` only where the page's edits travel on another channel (the web: how many changes it made to them), so the build waits for them. A good build is taken at once, a clean state on it |
| `example { id }` | web only: switch to an example's text and host modules, a clean start |
| `source { file }` | local only: answered with the text and its highlighted spans, as the build the diagnostics are of read it (the one in use where `texts` is `built`, else the last attempt) |
| `stop`, `tryAgain` | kill the runner; a new runner after a refused start |
| `standIn { id, command }` | to a host half; answered |
| `steps { stream, from, to }`, `variables { stream, paths, at }` (or `frame` for `at`) | the record (§4), a stream named by `streamOf(ran)` (`start:<name>`, `context:<name>`, `job:<number>:<attempt>:<context>`); `steps` answers the steps numbered `from` to `to`, both among them, that are kept, each with its number and each statement with what it changed: the numbers have holes where steps were dropped (§4), so a step is found by its `step`, never by its place in the answer, and what dropped steps changed under a statement kept is told once per variable, as it last stood; `variables` takes `at`, a step, or `frame`, a running frame: the stack at that step, innermost first, library frames included, as the step begins: what its own line writes is there from the next one on, or the stack of that frame as it stands now, which is kept whatever steps were dropped; a frame some line waits for says `isWaitedFor`, which a step out goes to; refused for a step not kept or a frame that runs no more. Names are resolved and a value is a `RecordedValue` (`protocol/record/record-protocol.ts`): a whole number as its digits, a struct's fields by name, a future as `{ id, of }` |

**Which build is in use, and how the texts stand against it.** Nothing builds by itself after a
shell's first build: not an edit, not a file changed on disk, not a breakpoint pressed. A build is
made only while no run lives, and nothing starts from a `build` command's taking to its end (`start` is refused),
so there is one build at a time, `taken`, and none offered beside it.

- A shell tells its session the texts as they stand whenever they change (`Session.textsRead`, what
  `textsOfProgram` reads of a workspace beside `ProgramBuilds`, a query that builds and keeps nothing): the key a build
  of them would be told by, and each file's digest.
- `texts` (`TextsStanding`) is derived from that reading at each telling, never set:

  | `texts` | Means | The top button |
  | --- | --- | --- |
  | `built` | the texts are those the build in use read | Run main |
  | `ahead` | they differ, and no build of them was tried | Build |
  | `failed` | they differ, and the last attempt, of these very texts, failed | Build |

  The comparison is with the build in use, never with the last attempt: text put back as the build
  read it is `built` again, and a failed attempt's diagnostics go with it. With no build in use yet
  it is `failed` or `ahead` by the last attempt alone.
- `changed` are the files, by the path a build names them, whose text differs from the build's in
  use, one made or deleted since among them; empty where `texts` is `built`.
- `stale` and `offered` are gone, and `behind` (a page's word for "the last build failed") with them.

An answer is `Answered<Kind>`: `done` with its result, or `refused` with why. How one is read
(`resultOf`, `refusalOf`) and a refusal written (`refused`) are beside the type, for a session, a
transport that could not reach one and a page alike.

| Event | Carries |
| --- | --- |
| `build` | `taken`, the one build in use (number, interface, its files); `latest`; `making` (a shell is making one); `project`: the entry, files and packages as last read, whatever came of the build; `texts` and `changed`, below; `diagnostics`: the build's in use where the texts are its own, else the last attempt's |
| `run` | none, playing, paused or ended (how: `RunEnd`), build, busy since, what refuses every start (`refused`), and once its runner loaded `leftToPerson`: the keys of the asynchronous externs no host module implements, so a call of one waits for the person |
| `next` | what one step would let through, and the held queue |
| `start`, `context` | two kinds, never one: name and how it stands (`Standing`, §7.2). A start says its `function` (its start key) and `isMain`, whether it is the start of the program's `main`: its `name` is the session's own spelling, which tells it from another and says nothing more, so no reader compares or parses one. A context says its `parent` (a ref: a start, or the job that made it, `trackOf` for its track), `startedBy` where a start of the session's made it, and the `function` it runs with its first `input` once its record told them: the function a block of one call calls, with what that call gave it; any other block by its own name, with no input. No `wait` event: a wait is told with what waits |
| `moment` | what happened in a stream, in the run's one order (§7.1) |
| `call` | `order`, its place in the run's one numbering of the calls asked and the lines logged, given as it is first asked and kept as it is told again; state (open; held; done; withdrawn; unanswered), key, arguments, outcome, asked, answered, answerer (kind and words), `by` (a ref), its lines (`site`, `authorSite`, §7.3) and where it happened (§7.5) |
| `clock` | the time. The timers that wait are not told: a page reads them off the waits it holds and the clock (`timersOf`, §7.5) |
| `log` | `order`, its place in the same numbering as a call's; level, text, fields (JSON), `recorded?` (what the call of `/std/log` that logged them was given, a `RecordedValue`, a struct or a map, where the record holds it: `fields` is what was logged, and of these a page takes only that a text of it is a `Decimal` or a time, where its own JSON is that text), `by` (a ref, or `{ standIn }` for a stand-in's own words: a start it asked for refused), line, `where` (§7.5) |
| `standIn` | id, package and version, panels, published state, needs the person, failed with its error, `where` |
| `record` | a stream's span of step numbers, `first` the oldest kept and `last` the newest, those between with holes where steps were dropped, so never a count (§4); `authorsFrom`, the number from which every step of the person's own code is kept (0 with none dropped), which is what says "earlier steps are no longer kept" of a stretch beginning before it; `othersFrom`, the same of every other step, a library's and the std's, so a step not kept below either was dropped, where one above `last` is not recorded yet |
| `breakpoints`, `hit` | §7.6 |
| `panel` | a panel's file changed: the frame loads it with the next attempt |

**What is awaited** is a union by kind (`Awaited`, `protocol/awaited.ts`), so no field is optional
that its kind always has:

```ts
type Awaited =
  | { kind: 'timer'; timer: number; until: number }
  | { kind: 'instance'; instance: string }
  | { kind: 'call' | 'job'; call?: number; standIn?: string }
  | { kind: 'other' };
```

- **A timer has an identity,** `timer`: the id of the future it fills in the run that made it, as
  an external call's is. Two timers of one instant are two. What fires stays an instant,
  `TimerNamed { of, at }`.
- `call` and `job` are two kinds of one shape: a job's result is awaited before any call of it
  is open, and a page says which. The call one is on is read by `callAwaited`.
- A wait (`WaitShown`) is one with `since`, its line, waypoint and the `frame` it stands in; what a recorded future is `of` is one too, so a page shows
  both by one renderer.
- **How an event is held** is agreed beside the shapes (`protocol/agreed.ts`): the last
  `passingKept` (10,000) log lines, each told from another by its event's `id`, and the last
  `standInStatesKept` (32) states of a stand-in, by the session's log and the page's projection
  alike. Every moment of a run is held, with no hole, a moment's place its number.
- `SessionSeams.stepsKept` says how many steps of the person's frames a session keeps of each
  stream, and as many of the others'; unless said, 10,000 of the person's and 100,000 of the
  others' (`session/run/run-kept.ts` says what a window costs).
- Each entry of `BuildShown.files` carries `module`, the module's id as a `Site` names it, beside
  its path: the page reads a site's source through it and spells no module id itself.

## 4. The statement record

- One stream per (instance, durable or live), in two windows, each of a size of its own (10,000 and
  100,000): the last steps of the person's frames, by the path of the function called, and the last
  of every library's, the std's among them, so a library's
  steps never push out the person's. A step's number is its place in the order told, for the
  stream's life: the numbers kept run from `first` to `last` with holes where steps were dropped
  (a library's between two of the person's, or the reverse) or never happened (`restored`). What a
  dropped step did (stack, variables) is folded into the step kept before it, or into the state
  before them all, so a step kept still gives its stack and values, and a dropped start never
  loses the present.
- Events (`src/runtime/observer/record.ts` is the exact shape):
  - `call { frame, function, parent?, inputs? }`: frames numbered per stream, the stack
    the chain of `parent`; `inputs` absent on a frame told late.
  - `statement { frame, at }`: `at` an instruction of the frame's function; its line from the
    Definition's spans.
  - `set { frame, variable, value }`: the variable by position in the entry's `variables`, after
    the statement that wrote it. The stream folds what a statement changed.
  - `return { frame, value }`; `unwound { frame }` (stopped, or left by a panic).
  - `restored { kept }`: only the stream's first `kept` events stand.
  - `of { frame, of }`: code in a frame of the std's made a future; `of` is the runtime's `WaitCause`
    (`runtime/observer/waits.ts`, the one a wait's reading uses): `timer { until, future }`,
    `instance { instance }`, `call { extern, future }`, the future's id in its run, which the
    host's extern is given too (`HostCall.future`). A future carrying `frame` leads to its cause
    through this event, so no reader knows a std function by name. An async call of the std's given
    one noted future gives a future of the same matter; given several in a collection, of none.
    What a future is of is kept per run: a durable run read back has lost it for a call parked
    before the commit. The session's stream keeps a cause by its frame, so this shows only on a
    future told with no `frame` after the read back.
  - A `set` is told wherever a variable may have been written, changed or not.
- A value is `Shown`: cut at 64 parts or 400 characters, with its real size; a context, call or
  timer by id, with its call's frame; a shared struct by id; a whole number past 400 digits as
  `{ integer, negative, digits }`; what a start gave at ten times those sizes; a handle to an instance as `{ instance, type, name }`.
- The seam: `HostBinding.observer?: RunObserver` (`src/runtime/observer/observer.ts`), whose
  `recording(of: RunNamed)` gives who listens to a stream, asked once. A runtime keeps the streams,
  each with its counters and frames, across its worlds; a new runtime begins afresh. The windows and
  the fold are `StreamSteps` (`src/playground/record/stream-steps.ts`): the last steps of a stream,
  with the calls' state before them.
- Definition, recording builds only: a `statement` instruction, `variables` on recorded entries
  (names in `ProgramDebug.functions[].variables`), and `written: true` on a call its author
  wrote, so the frames of operators, conversions and loop cursors are left out. Recorded is an
  entry written from a body in the program's own packages, marked `written`: the person's code and a library's alike, which of the two its
  module says, so a constant's initializer and a context constant's
  accessor are not told. Definition v34, run tables v13, each marked `recording` in such a
  build. Those entries stay unoptimized because the build records, not because they have names.
- Known and accepted: a library call that calls another tells both frames (`find`, `findIndex`),
  so a stack has no hole; a struct's entry computing field defaults is a frame alone, with no
  statement of its own, the person's struct's too; a `for` line steps where it stands and again per pass; a variable out of scope keeps
  its last value (no event says it left; none is planned).
- A run cannot outrun its reader: a stream is told by itself at most once in a quarter of a
  second, its first stretch at once, and before anything else the runner tells. What gathers
  meanwhile is bounded: past `stepsKept` events they are let go and the stream is told as it
  stands (`recordStands`, `StreamSteps.state`), which the runner keeps beside for that
  (`record/stream-steps.ts`, kept on both sides). Its `StreamState` is the one shape of the record
  that crosses whole, by structured clone alone: never JSON, never to a page. So an endless loop, which never hears its
  session, posts a bounded size at a bounded rate, a stop is answered, and a page gets a `record`
  event a few times a second; what a killed runner had not told yet is lost.
- A stream's state is its record's, which a host binds (the seam above); a
  future `of` a call is tied to the session's `called { call }` by the run and the future's id
  (`fills`, §2); a wait is tied to its stack by the frame it names (`Wait.frame`), never by a step, which leaves the window while the wait stands.
- A plain build's emitted code is what it was. Its encoded Definition and its run tables are new
  format versions (the optional fields' absent marks, the mark `written`), so its hash is new too.

- **A step as a page reads it** is a `RecordedStep` (`protocol/record/record-protocol.ts`): a
  `call`, a `statement` with what it changed, a `return`, an `unwound`. A statement's step carries
  `over?: number`, the step that ended it (the next of its frame that is no call, the frame's
  return or its unwinding; none while it is open): what it changed shows from there on, and a
  page infers nothing from the shape of the steps. One ended by a step the stream dropped is over
  from the number after the step held before that one.
- **A `select`'s case that binds is a statement** of its own, at its line, begun where it won: what
  it binds is told there, and a step stands on the arm taken.
- **A stack is whole down to what was started, at every step.** A frame whose caller ended hangs
  under the nearest caller still running: `FrameShown`s of a `variables` answer are that chain,
  where a `call` step's `parent` stays the frame that made the call. The stream does it as a frame
  ends (`record/calls-held.ts`), a return and an unwinding alike, and the recorder tells a call
  told late under the nearest caller still running.

## 5. Toolchain entries (spikes 1, 3, 4)

| Entry | Owner | Used by |
| --- | --- | --- |
| `programOverStd`: the one assembly of a program over the std | P1a (done) | every builder |
| **A build from a workspace:** one unit in `src/playground/` taking a workspace of P1e's `servedProjects` (over `memoryFiles` in the web, the disk under `ista dev`) and giving the built module with its interface; `programInterface` moves below `cli` with it. The hand-written in-memory workspaces of tests (`build-workspace.test.ts`, the bench kit, `exports.slow.test.ts`) move onto `memoryFiles` + `servedProjects` | P1c | P2b, P2c |
| `serveLanguage(connection, projectsOf)`, `servedProjects(root, { files, sideRunner })`, `memoryFiles(texts)` | P1e | P2c |
| `ProjectFiles`: gains `sourcesIn` and `stdModuleAt`, loses `resolvedPath`, has no disk defaults | P1e | P1a, P1c |
| Limit of the files seam, accepted by the lead: paths go through `pathe`, which reads `\\` as a separator everywhere, so a file or folder whose name holds one is not found. Addresses are spelled as Node's `pathToFileURL` (no `vscode-uri`) | P1e | all |
| `ProjectFiles` gains `isDirectory` and `readings()`: `{ files, note(path), isCurrent() }`, the one rule of what still stands as it was read (disk: stamps and settled tick; memory: the texts). `Workspace.filesChanged` is gone: `Workspace.refresh()` begins a pass, and `ProgramBuilds.pending` calls it. A `ProgramLoader` returns `{ program, isCurrent }` | P1e | P1c, P2b, P2c |
| `@istalang/ista/language-configuration`: `languageConfiguration`, the extension's `language-configuration.json` | P1e | P2c |
| Ranged edits accepted by the server | P2c | — |
| One browser-shim fragment, exported, for the examples, the site and the playground | P1d | P2c |
| Hosts composition below the CLI: addresses in; externs, playgrounds and problems out, as data | P1a | P1c, `ista run` |
| `Driving.admit`, one world per run, `PacedRun.timers()`, `PacedRun.fire(timer)` | P1b | P1c |
| **The authored mark,** now `written` (Library lines): one predicate at lowering (the entry is written from a body of the root package or one it links), a mark of its own on the Definition's entries in every build, its module saying which | P1b | the nearest line (P1b), the record (P4a, which stubs the predicate until P1b merges) |
| `RunObserver.committed(Commit { instance, parent, own, state, waits })` (`runtime/observer/observer.ts`, bound as `HostBinding.observer`); `parent` is a `Ran` (`RunNamed \| JobRan`), what made it (the instance that spawned it, or the job whose live code called into it first, itself and not its instance alone, else the live run), since an instance and a live run may bear one name and two jobs of one instance each make their own; a context's panic is a commit whose `state.kind` is `panicked`; `own` is false for the job loop's bookkeeping and counts library code as well as authored; a waiting commit's timers and watched instances are in `waits` only | P1b | P1c |
| `Site { function, module, line, column }` (§7.1a), one-based, undefined in a release build: `HostCall.site()`, `LogRecord.site`, `Delegation.site`, `Wait.site`; the author's own line beside it, `HostCall.authorSite()`, `Delegation.authorSite` | P1b | P1c |
| `Wait = { site, waypoint }` with a kind: `timer { until }`, `instance { instance }`, `call { extern }` (the extern's key, as `called.key` and `HostExterns` carry), `job { job }`, other. It carries no time: the session stamps `since` when it hears the wait | P1b | P1c |
| The job link `JobLink { instance, job }`: `RunObserver.delegated(Delegation)` and a wait of kind `job` carrying the same number; the attempt of it live code runs, `JobRan`, is what `HostCall.job()`, a job's waits, logs, stream and `RunObserver.served` say (P9) | P1b | P1c, P4b |
| An interface build of every exportable public constant: `--public-consts`, `describe.constants { named, everyPublic }` | P1b | P1c, P3 |
| Highlighted spans of a source text (`highlight()`, existing) | — | P2b |

## 6. The frame and a panel module (owner P2a; loading P2b and P2c; spike 2)

- `Frame({ view, loadPanel, source })`: `view` is the projection's; `source` is either
  `{ editor: ReactNode, examples?: ReactNode }` (P2c's Monaco and its example picker, each put
  where the frame has a place for it) or `{ read(file): Promise<{ text, spans }> }` (P2b's
  transport, the `source` command), shown by the kit's read-only viewer, P2a's. The mode is which
  of the two `source` is. The web shell is given its frame (`createPlayground({ frame })`): a
  page's is `Frame`, the workspace's `./frame` export.
- The theme is the frame's, the person's choice kept in the page's state; what stands in the
  frame reads it there (`useTheme`), and the editor is shown in the design's colours as they
  stand where it is placed.

- Default export `Panel({ session })`; optional `report(session)` and `titleOf(item)`;
  `design.md` §4.2 is the `session`. `session.send(command)` returns a promise of the answer.
- A panel listed carries `place` (`PanelPlace`, `src/playground/protocol/runner/panel-place.ts`; protocol
  version 5): `{ at: 'side', icon }`, `{ at: 'side', under }`, `{ at: 'bottom' }` or
  `{ at: 'main' }`, checked as the list is read (`panelsProblem`). The page's own panels declare
  theirs the same way (`playground/panels/built-in.ts`, `frame/places/own-panels.ts`), their ids
  the package's (`builtInIds`, `framePanelIds`, `src/playground/protocol/runner/built-in-panels.ts`),
  which no plug-in's panel may take. `open(panel, item)` and `under` name a panel by one rule
  (`panelNamed`); `design-next.md` § Where a panel stands is the whole contract.
- `PanelHead({ title, moved, ended, children })` has no `about`: the place names the panel.
- A panel of sections is `Panel` with `of="sections"` and a `Section` each (`kit/blocks/fold/fold.tsx`):
  one look, no box, its folding the page's state at `folded:<name>`. Start, Debugger and Calls are
  built so. Calls holds To answer, then Answered; there is no `answer` panel or id, and
  `open(builtInIds.calls, call)` is how a call left for the person is led to. The Calls icon counts
  what is left for the person (`callsReport`).
- A panel's session is declared in two parts (`src/playground/page/panel-session.ts`):
  `PageSession`, what any panel of the page reads and does (`manifest`, `run`, `selection`,
  `select`, `starts`, `contexts`, `build`, `item`, `open`, `start`, `call`, `openSource`), made by
  `pageSessionOf(view, panel)`; and `PanelSession<State> extends PageSession`, one stand-in's part
  beside it (`state`, `send`, `calls`), made by `panelSessionOf`. A plug-in's panel gets a
  `PanelSession`, member for member as §4.2 lists it. The frame's own panels have no host half:
  they get a `PageSession` with the whole view beside it (`BaseSession`: `viewed`, `command`, and
  the frame's `read` and `say`), so nothing the contract names is spelled a second way for them.
- `openSource` takes what the view's does (`SourceLine`: a `Site`, or as much of one as names a
  line), so a diagnostic's place opens as a call's site does.
- `PageSession` holds `starts`, `contexts` and `build` as `Viewed` does (maps by name; the builds
  shown), one shape for the frame's panels and a plug-in's: the kit's `ranWords`, `scopeOf` and
  links (`SiteLink`, `RanLink`, `Elsewhere`, over `Linked`) read either, so a plug-in's rows lead
  and count as the built-in ones do.
- A panel takes values from the kit and React only; of `@istalang/ista/playground` it imports
  types alone. A value imported from that entry is bundled into the panel whole (the session, the
  runner, the build), which a page cannot run. What a panel needs of the package's logic is the
  kit's to export (`scopeOf`, `decoded`).
- React and the kit are shared, never bundled into a panel: locally by an import map the page
  build writes, in the web by one build graph. `ista dev` bundles each panel with rolldown,
  React and the kit external.
- One stylesheet: `ista dev` builds Tailwind once over the page's and the panels' classes, each
  found the one way, in the page's built scripts and HTML and in a panel's sources.
- A `panel` event says a panel's file changed; the frame loads it with the next `attempt`.
- `LoadPanel(id, attempt)` gives the module; the frame shows it after the stylesheet. A panel
  that throws is loaded again with the next `attempt`.
- The built page ships under `dist/playground-page/`, placed empty by P1d, written by P2a, read by
  P2b: `index.html`, `page.js`, `page.css`; `importmap.json` (an import map); `react-exports.json`
  (module name to its export names).
- What the package and the workspace both need to know has its one home in the package, since
  the package cannot import the workspace: the outputs' names and shapes are
  `src/playground/page/page-outputs.ts` (P1c, moved from P1d's `playground/page-outputs.ts`),
  exported by `/playground`; P2a writes through it, P2b reads through it.
- Local serving, shared by P2b (server) and P2a (the page's local entry), each unit P2b's, in
  the package, exported by `/playground`:
  - `httpTransport(base, seams)` (`src/playground/page/http-transport.ts`): fetch only, its own
    reconnect from the last id, closed while the tab is hidden. P2a's local entry calls it with
    the page's own address as `base`.
  - The server's addresses (`src/playground/page/local-addresses.ts`), all relative to the
    page's: `events`, `commands`, `panels/<key>.js?attempt=<n>`, `page.css?attempt=<n>`; server
    and page both go through it. Beside them `panelKey(standIn, panel)`: a panel's key in the
    `panel` event and as `LoadPanel`'s id is `<standIn>/<panel id>`.
  - Locally `page.css` is the one sheet `ista dev` compiles, not the built one. `PageOutputs`
    gains `styles` (file `styles.css`: the page's stylesheet source, imports flattened,
    `@import "tailwindcss"` kept), declared by P2b, written by P2a's build, which a
    built page always holds.
  - `ista dev` writes `importmap.json`'s map into `index.html` as it serves it, before the
    first script; P2a's `index.html` carries none. The local `loadPanel` is P2a's: import the
    panel's address, swap the stylesheet link to the next attempt, wait for its load, resolve.


## 7. A run's history and the place looked at

One history, told by the session and read by every panel: the page is told what happened and
where, and derives a place looked at from it.

### 7.1 The `moment` event

```ts
| {
    readonly kind: 'moment';
    /** Its place among the run's moments, from 0, by one: the one order over every stream. */
    readonly moment: number;
    /** Whose it is (`streamOf`). */
    readonly stream: string;
    /** The last step of the stream's record as it happened; none where nothing was recorded. */
    readonly step: number | undefined;
    /** The clock's time as it happened. */
    readonly at: number;
    readonly site: Site | undefined;
    /** The modules its stream began a line of in the steps it is the first told at. */
    readonly ranIn: readonly string[];
    readonly what: MomentWhat;
    /** How its stream stood from it, until its next moment. */
    readonly stood: Standing;
  }

type MomentWhat =
  | { kind: 'began' | 'awaited' | 'failed' | 'unsettled' }
  | { kind: 'returned'; value?: RecordedValue }
  | { kind: 'called'; function: string }
  | { kind: 'answered'; on: Awaited; outcome?: Outcome }
  | { kind: 'saved'; awaited?: Awaited; outcome?: Outcome };
```

- **A moment says a thing once:** `what` says what happened, `stood` how the stream stood from
  it. What an `awaited` awaits is `stood.waits`, and why a `failed` did `stood.error`. What a
  call returned is what happened, so the `returned` moment's own (`value`): its stream stands
  `returned` with it only where it came to rest, and a call that returned into a context still
  waiting leaves it `waiting` (`decisions.md`, "A `returned` moment keeps its value").
- **The kinds:** `began`, a start begun or a context made, by a host's call too; `called`, a call
  into a context that already stood began running in it, `function` as its record names it
  (`/pkg/main.twice`), never a start key; `awaited`, it stopped, one moment a stop, awaiting
  several where it chooses (`select`); `answered`, what it awaited was answered and it runs on;
  `saved`, a context's commit, with what the stretch saved had awaited where an answer began it;
  `returned`, a call of it returned; `failed`, by a panic or a crash answered into it, never also
  a `saved`; `unsettled`, a start or a job ended with what it began still open.
- **Every step has an owner:** the stop of the stretch it ran in (`ownerOf`). A start that awaits
  a context runs no line of the context's jobs, each a stream of its own.
- **`stood`:** the last moment of a change and its `saved` carry the standing the session keeps by
  that change (state, `returned`, `error`, and the waits as a `start` or `context` event tells
  them); a moment before them in the same change is `running`, or `returned` with its value until
  the call after it. So how a start or a context stands is derived once, by the session.
- **Told as the runner stays quiet,** and as a run ends: what a turn did is known whole only
  then (a wait heard first as `other` gets its cause, a stretch that failed is restored). A quiet
  that sets it going again (the session asking it to serve the contexts) tells none, so a wait on
  a job is told with the call that job made. `at` and `step` stay those of when it happened.
- **In a stream's change, in this order:** `began` or `called`, each `answered`, then its end
  (`returned`, `failed`, `unsettled`) or `awaited`, then `saved`. `answered` and `called` stand
  at the step of the stream's moment before them.
- **What ran is the runtime's to tell:** a context's commit says each call into it that began and
  each that returned, and how many still run (`committed`, §2); a start's end says what it gave.
  Nothing is read off the statement record, so a return whose step the record dropped keeps its
  value.
- **A save is told after the end of the stretch it saved:** the runtime often commits once more
  before a call's return is told (the std's own await under it), and the save is told behind
  that return. A save with no wait has its commit's line as `site`.
- **Immutable and whole:** a moment is told once, in order, and never changes; the session keeps
  every moment of a run until the next clean start, whatever steps a record drops. A `run` event
  with a new number drops them on the page.
- **A stretch is derived, never told:** a stream runs from a `began`, `called` or `answered`
  to its next `awaited`, `returned` or `failed`; a `saved` falls inside or at the end of one.
  Nothing takes time inside a stretch, so its steps are at its ending moment's time.
- **A failed stretch that runs again** (§4) tells `failed`, then `answered` again from the save
  it went back to: the history keeps the failure, the record drops its steps.

### 7.2 How a start or a context stands

```ts
interface Standing {
  state: 'running' | 'waiting' | 'resting' | 'returned' | 'unsettled' | 'failed';
  waits: readonly WaitShown[];
  returned?: RecordedValue;
  error?: Failure & { frame?: number };
}

type RunEnd =
  | { how: 'stopped' } | { how: 'finished' }
  | { how: 'crashed'; call: number }
  | { how: 'panicked'; by: RanBy; message: string }
  | { how: 'failed'; message: string };
```

- `waiting` always has a wait. `resting` is a context alive with no wait and no return known,
  until a call comes. `returned` is a start or a context whose function returned: a context
  called again stands `returned` with what the last call gave, and one whose commit says a call
  into it is still open, waiting on nothing told, is `running`.
- **What it returned has one shape,** a `RecordedValue`, for a start, a context at rest and one
  that ended alike (a `call` command still answers `json`).
- **A run that panicked names its start and message;** its trace is that start's
  (`Standing.error`).
- **A crash fails what it came into where that waited:** the context at its wait on the job, the
  start that served it at its wait on that context. The `failed` moment's `site` is that wait's
  line, and `Standing.error.frame` its frame, as `WaitShown.frame` is a wait's: a page reads a
  failed standing's stack in that frame, else at its record's last step.
- **What a run's end leaves open:** a start not over is `unsettled`, standing on what it awaited,
  its `unsettled` moment at that wait (the wait's site, the step of the stream's last moment);
  one on no wait was running. A crash let through to a call a context's job made fails that
  context, `answered` by the crash then `failed`, and is told in the order it happened across
  streams: that context first, then the start that awaited it, `answered` by the context and
  `failed`. It failed once: what another start's serving of its job has it commit before the
  run ends tells nothing. A context is never `unsettled`: it is the
  store's, and stands by its last commit. A call open then is `unanswered`: it keeps `asked` and
  has no `answered`.
- **A start** runs in the build in use (§3), and is refused while a build is being made. The clock
  of a run is set to the real time as the first start of a clean state comes; one a person moved
  before that stays.
- **`start` of a function that runs in a context** (`mark: 'ista'` in the interface) is the
  session calling it into a context of its own, with no parent: it stands among the contexts,
  never the starts, saying who asked for it (`startedBy: 'person' | { standIn }`; none for one the
  program made, whatever its `parent`). Its inputs are checked first; one that fails before its
  first save is told `failed`. Its `name` is the session's own and never shown: a person reads
  its function and its number among those so started (`contextOwnName`).
- **The functions a person is offered** are the program's own: `ownStarts(interface)`
  (`src/playground/build/own-starts.ts`), those declared in the root package, private ones left
  out.
- **What a stand-in's `describe` gives** (`CallWords`): `title`, `result`, `answeredBy`; `listed`,
  where the page lists it, read by `listedOf` alone: `calls` (the default), `logs`, a line among
  what the program logged, or `nowhere`, its own plumbing, which no list has and which is no stop:
  its answer passes by itself, paused too, and `next` neither names nor holds it. Where the run
  stands at a breakpoint it waits, and passes as the person goes on; `failed`, that it failed in
  the stand-in's terms where the program was given a value; `noun`, what the stand-in calls such a
  call, the kind Logs shows of one listed there; `panel`, the id of its panel that shows the call,
  which Calls leads to.
- **A build under way:** `ProgramBuilds.pending` gives a build as one to make (`BuildToMake`),
  undefined where nothing moved, and a shell makes it inside `Session.building(make)`, which says
  `making` until the making ends, however it ends. A `BuildMade` carries `told`, what its maker
  tells builds apart by; one whose `told` is that of the build in use is counted and never
  offered.

### 7.3 Whose line a site is

One rule for every `Site` the page is given: a moment's, a wait's, a log's, a call's,
a statement step's and a frame's.

```ts
export interface Site {
  readonly function: string;
  readonly module: string;
  readonly line: number;
  readonly column: number;
}
```

- **A site is the line that really ran:** the nearest frame of the program's own code, the
  person's or a library's. Only the std's code stands at the line that called it. So a wait, a
  save or a log made inside a library stands on the library's line.
- **Whose a line is, its path says,** and nothing else: `isOfLibrary(module)`
  (`foundation/language/names/code-owner.ts`), the std's paths among the libraries'. No event, frame,
  site or file carries it.
- **Only a line somebody wrote:** a site is never in code lowering built (an extern's wrapper),
  nor a wait's frame; `HostCall.site()`, `LogRecord.site`, `Delegation.site` and `Wait.site`
  follow the same rule, so an extern a library calls is told at the library's line.
- **A call says a second line, `authorSite: Site | undefined`** (the page's `call` event, beside
  `site`): the person's own line that led to it. It is `site` again where the person's code made
  the call, else the nearest line of theirs up its stack; a call a delegated job made takes the
  `delegate`'s, up the stack of the context that delegated it. Undefined where no code of theirs
  is up its stack, and in a release build. The runtime says the same: `HostCall.authorSite()`,
  `Delegation.authorSite`.
  - Why: a library makes all its calls at one line of its own, so a list of them by `site` says
    nothing. A row of calls shows and links `authorSite ?? site`, by the kit's one `CallLink`.
  - Always told, never left out where it equals `site`: absent then has one meaning, no line of
    the person's, and no reader compares two sites.
  - Up its stack as a trace reads one: of a library's future made on one line and awaited on
    another, a call it makes after a wait of its own is led to by the line of the `await`; and in
    a context running a library's function alone (`once("job") work()`), by the person's line of
    the `once` until the library first waits, by none after: their block has returned by then.
  - Of a call alone: a wait, a save, a log, a step and a frame stay at the line that really ran.
- **A statement step** (`RecordedStep`, `statement.site`) stands at its own line, in whatever file.
- **A frame's `site`** (`FrameShown`) is the line it stands on, in any file, its variables told
  alike; none for a frame with no lines to tell (an extern's, a struct's computing its defaults) and
  for one with no line in the record yet, or any more.
- **A wait's `frame`** (`WaitShown.frame`) is the frame it really stands in, a library's where
  the wait was made there.
- **A build's files** (`BuildShown.files`) list a library's and the std's among the person's, in
  both modes, a std module's by its document (`std:time.ista`); `source` reads one as any other, and
  nothing edits it.
- **A log record says `by: RunNamed`** (`LogRecord.by`), and `recorded`, a count alone: the stream is `by`'s.
- **A wait no written code led to** (the runtime's own job loop) is left out. One a library's
  function makes is told though the person's code is nowhere in its context: `once("job")` may
  run a library's function alone, and that context is named by it (`function`, `input`).
- **A message names a function as its author wrote it** where it is written: the runtime's
  messages of a host's extern (`The host's askManager rejected: x`) and the session's `<host> gave
  what doesn't fit askManager: …`, through `functionName`
  (`src/definition/keys/spelled-names.ts`). A failure's `message` is shown as told: it carries no
  field for its function, and the page reads none out of its text.
- **A named type's schema lists its type arguments:** `types.read|write[<key>].typeArguments`, the
  schema of each, in order; absent where it has none. `shapeOf` gives them on a `struct` and an
  `enum` shape, and `typeWords` writes `Result<String, String>`. No reader parses a type's key.

### 7.4 The position (page only)

The session holds no position: replay is the page's (design §2.4).

- **One position for the page:** `{ run, moment, step? }` (`Position`,
  `page/held/run-there.ts`), or the present. `step` is a step of that moment's stream within the
  stretch the moment ends or stands in; none looks at the moment itself.
- **A step's place** is derived from the moments: step `s` of a stream belongs to the stop of the
  stretch that ran it, the first of that stream's at or after `s` (`ownerOf`,
  `src/playground/history/stretches.ts`, the one search). A step past its stream's last stop has
  no owner yet: it is of the present. The timeline's line moves over the places of
  a stretch, then crosses to the next or the previous stretch, whatever stream it is of; that
  something began is no place. One derivation (`src/playground/history/`), for the session's steps
  and the page.
- **The places are the session's to say** (`places`): every one a step over, into or out can stand
  on, by stretch, so the drag and the steps come to the same ones. A save and what it saved are one.
- **A step looked at is a stand:** a `statement`, or a `call` its caller's code wrote (`standsOf`
  in `src/playground/history/steps/stands.ts`), or the `return` a step out landed on, which stands on
  the call that was made. Never `step ± 1`: the steps a record holds may have gaps.
- **The last moment is the present:** a page asked to look at it looks at the present, whoever ran
  it selected. Paused at the present with nothing ever selected, whoever ran last is.
- **Selecting a context** changes which stream's stack and variables are read, at that stream's
  last moment at or before the position; it never moves the position.
- **The position selects its context:** wherever it moves, by a step, the line, a mark or a save,
  the context it is in is the one selected. One selected by hand holds until it next moves; at
  the present, what was last selected by hand is.
- **A save or any mark pressed** sets the position to that moment.
- **A moment stands on the line its site names:** its stack is read at the step that line began,
  its calls not yet returned. The line moved never shows one line twice running: that line is no
  place of its own just before the moment, and one run over and over is one place.
- **The lines of a path are places only where it is ticked in the timeline's filter** (§7.3,
  `PathsShown`), for the steps and the line alike. What a stretch began a line of is told with its moments
  (`ranIn`), never asked later: one that began no line shown and awaited in a hidden path has no
  column, a context or a job has a row or a lane where its function is shown or it began a line
  shown, and a wait in a hidden path is no place: neither the line's keys nor a drag come to it.
  From a place in a hidden path (a breakpoint there) every step goes to the next line shown, and
  back to the one before. A row or a mark goes to its place whatever it says, and every place
  shows the line it really stands on.
- The clock shown is the position's moment's `at`; times are written in the person's own zone.

### 7.5 The run as of a place

One place is looked at, and the whole page is of it. The session holds no place: it says where
each thing happened, and the page derives the rest once.

**Where something happened** (`Where`, `src/playground/protocol/ran-by.ts`):

```ts
interface Where {
  /** It happened before the moment so numbered: how many had, as the session heard of it. */
  readonly before: number;
  /** The stream whose code did it, and the last step of its record then; none where no stream's did. */
  readonly ran?: { readonly stream: string; readonly step: number };
}
```

- `before` orders among every stream, `ran.step` within its own, a line's order: a stream's
  moments are told as it stops, so `before` alone is the same for all a stretch did.
- No `ran`: an answer let through, a delegated job's live code (its log, its call's end), a
  stand-in's publishing, a stream with no record.

| Event | Field | Says |
|---|---|---|
| `log` | `where` | where it was written; a context's, told at its commit, by what its run said of its record then (runtime `LogRecord.recorded`) |
| `call` | `askedWhere` | where it was asked; a delegated job's first call, where its `delegate` stood, so it is there from the wait on that job; a later call of the same job, where the run stands as it is made |
| `call` | `answeredWhere?` | where its module or the person answered it |
| `call` | `endedWhere?` | where it stopped being open or held: its answer passed to the program, the program let go of it, the run ended |
| `standIn` | `where` | where it published `state` |

The `Where`s order; the times beside them (`at`, `asked`, `answered`) are the clock's, shown and
never ordered by: a delegated job's call was really made (`asked`) after the place it is asked at.

**The derivation** (`runThere(viewed)`, `src/playground/page/held/run-there.ts`): `RunThere` is
`clock`, `starts`, `contexts`, `calls`, `logs`, `standIns`, typed as `Projected`'s, as
they stood at `viewed.position`. At the present it is `viewed` itself. Memoized on `viewed`.

- **Had happened by `{ moment: m, step: s }`:** what the place's own stream did (`ran.stream` is
  `moments[m].stream`), where `ran.step <= s`, `s` the moment's own step with none looked at;
  anything else where `before <= m`. So at a line, what that line did is not there yet, as its
  variables are not: a log shows from the next line.
- **A start or a context** is there from its first moment, standing as its last moment by the
  place says it left it (`moment.stood`): the session's telling, whole, nothing of a standing
  worked out by the page. In its own stretch looked at by a step, `running`.
- **A call** is there once asked; one answered later is `open`, with no outcome, `toAnswer`
  where the person answered it or it was never answered; one answered whose answer passed later
  is `held`. A call `unanswered` as its run ended keeps `toAnswer`: it was the person's, which To
  answer still lists. One the program let go of keeps it too and is nobody's by its state,
  `withdrawn`, from where it was let go: at an earlier place it is open and the person's.
- **Timers** are no field: what the streams await, each by its own name and with its wait, and how it
  `stands`: `ahead` or `due` by the clock, `missed` where the run was over (`timersOf`, `src/playground/page/held/timers-due.ts`), read off the present as off a
  place, by the one rule of them (`timersWaiting`, `src/playground/history/waits-stood.ts`), the pace's too.
- **A stand-in:** the last event it told by the place, of those held. It tells first as it is
  loaded, so one with none by the place had its telling of then let go of: it is absent from
  `standIns`, and its panel's session says `isStateLost` (`state` none), never an empty state.
- **Clock:** the moment's `at`.
- `moments`, `records`, `build`, `run`, `next` are of no place: read off `viewed`.

**A panel's session** (`panel-session.ts`): `PageSession.starts`, `contexts` and
`PanelSession.state`, `calls` are read from `runThere`, so a plug-in's panel follows the place
with no code of its own. What it does (`start`, `call`, `send`) is done now.
`PageSession.looksBack` says the page looks at a place gone by: what a panel reads is of then,
and anything it asks of its host half is answered of now, so it asks nothing it would show as of
then (the Database panel asks for no other page, and says so).

**The frame's own panels** read `BaseSession.there`: the whole view with `runThere` over it
(`viewedThere`, beside `runThere`), so the logs, calls, timers, clock, starts and contexts are of
the place, the Debugger's tree of contexts too. `BaseSession.now` is the view at the present: the
frame around the panels reads it (the timeline and the header draw the whole run), and so does
what is done now. There is no third name. The run was not over at a place gone by (`isOverThere`,
`playground/view/base-session.ts`; a panel's head says the end by `endedThere`): a call open
there reads as open, a timer as waiting. Whether a call can be answered is asked of the present
alone (`waitsNow`, `playground/view/calls.ts`), by Calls' To answer and its icon alike.

### 7.6 Breakpoints

- **Command `breakpoint { module, line, change: 'toggle' | 'switch' }`** changes one line's: set or
  taken away, turned on or off. **Command `breakpoints { on, at? }`** says whether the run stops at
  any, and with `at` replaces them all, `{ module, line, on }` each: a page restoring what it kept.
  Lines are of the text of the build in use. They outlive a run.
- **Event `breakpoints { at: (Breakpoint & { stands })[], on }`:** each on the line it came to;
  `stands` false where no statement begins there. `Viewed.breakpoints` holds it.
- **Lines travel with their text:** either command takes `texts`, by module, of a file no build has
  yet (code left with an error): the lines follow from it once one does, and `built` gives it.
- **Event `hit { place, hits, missed }`:** the run stopped at `place`, the very step its line begins at, or a
  step came to it; the view looks at it as it hears it. `place` is none once anything passes; `hits`
  tells one stopped at again apart. `Viewed.hit` holds the place. `missed` says a stretch of the run
  dropped steps before they were looked through (`Viewed.missedHits`).
- **Command `play { from? }`:** from a place looked at, to the next hit after it in what ran, nothing
  run, a run that is over too; else the program plays.
- **`stepTo`** answers with a hit's place where one is on its way: after `after`, where the page
  looks, else after `from`, where the context stepped stands.
- **Command `built { module }`** gives the text of a file in the build in use, which a
  breakpoint's line is of. `BuildMade.project.files` carry `text`,
  never told to a page otherwise.
- `linesMoved(from, to)`, which gives where a line went, is exported for an editor's text that went on since.
