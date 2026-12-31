---
status: done
---
PHASE p4a — done

SHIPPED:
  A recording build (`BuildRequest.recording`) whose run tells, to a listener per stream
  (`HostBinding.recording`), each statement of the person's code, the variables it wrote, each
  call and return, library code as frames only, the language's own calls left out; values cut at
  a size; futures and instances as references; `restored` on a durable run read back; a stretch
  that failed and ran again told once. A plain build's code, run tables and hash are unchanged.
  - checker: `FlowBlock.starts`; `written` on the flow's `call`/`callValue`.
  - definition v32: `statement` instruction, `variables` on a code entry, `written` on a `call`;
    `isToldByStatement` the one reading of a recorded entry.
  - lowering: `FunctionContext.recorded`, decided once per entry (`functions/recorded.ts`).
  - codegen: `codegen/instructions/recording.ts` (hooks; `ProgramDebug.functions[].variables`).
  - runtime: `run/compiled/recording/` (`events.ts` the contract, `Recorder`, `Recording`, `shown.ts`).
  - tests: `src/compiler/recording.test.ts`, `run/compiled/recording/*.test.ts`, and a sweep row
    (`test/sweep/checks/recorded-run.ts`): every corpus program run as a recording build, listened to.
  - docs: definition.md "Recording", codegen.md "Recording", runtime.md "The record", reuse index.

DEVIATED (both accepted by the lead, hcom #220338; the second batch asked for in #220789):
  1. Events are finer than contracts.md §4 as planned. `events.ts` is exact; §4 must say, before
     P4b forks (the first six the lead already applied; the last three are NEW since):
     - `call { frame, function, parent?, inputs?, library }`, `statement { frame, at }`,
       `set { frame, variable, value }`, `return { frame, value }`, `unwound { frame }`,
       `restored { kept }`.
     - NEW `of { frame, of }`: code in a library frame made a future of a timer, an external call
       or a context. A future carrying `frame` leads to its context through this event, so no
       reader knows `runtime.run`/`once` by name.
     - NEW `Shown` `{ kind: 'integer', negative, digits }`: a whole number past 400 digits.
     - NEW `Shown` `{ kind: 'instance', type, name }`: a handle to an instance (`spawn`'s).
     - A `set` is told wherever a variable may have been written, changed or not; the reader folds
       `changed` against what the variable held. A library async call given a noted future gives
       one of the same matter (`rt.call`'s `Call{future of context}`); one given several in a
       collection carries none.
     - Seam: `HostBinding.recording?: ({ name, durable }) => ((event) => void) | undefined`, asked
       once per stream; the runtime keeps the stream's counters and frames (`Recording`).
     - Definition: `call.written` beside `statement` and `variables`.
  2. "Byte for byte": a plain build's emitted code, run tables and program hash are identical to
     1e6f2f3f (QA: 295 conformance programs); its encoded Definition bytes differ (format v32, one
     absent mark per new optional field).

PLAN IMPACT:
  - P4b folds `set` into `changed`, owns the ring, and must settle the stream-key debt below.
  - P1b's merge replaces the `isRecorded` stand-in (root package) with its authored mark.
  - P1c's `steps`/`variables` protocol reads frames by number, positions as (function, instruction),
    names from `ProgramDebug.functions[].variables`, types and functions by Definition number.
  - A struct's entry computing its fields' defaults is told as a frame alone, `library: true`,
    though it is the person's module.
  - A `for` line steps twice before its first pass (where it stands, then per pass); `while` per pass.
  - `ista const` accessors are told as the person's frames on every read.

DEFERRED (QA's ambiguities C, D, E, unruled; yours to place):
  - C: `xs.find(fn)` tells two library frames (find, findIndex), the inner late and without inputs.
  - D: reports/p0.md lists type names in the debug information and an event for a variable
    leaving scope as "still to build in P4a"; plan.md P4a names neither; neither is built. A
    shadowed or out-of-scope variable keeps its last value in the record.
  - E: a call's future has no id tying it to the session's `called { call }` (contracts §2), and a
    frame's chain of parents can pass through a frame that already returned.
  - Not measured: recording's cost; a library of another package told as frames.

DEBT FILED (docs/work/playground/debts.md):
  - [ ] `isRecorded` stands in for P1b's authored mark; `isToldByStatement` then reads that mark.
  - [ ] Stream state is keyed by the identity of the host's `Listening` function (`recordingOf`);
        P4b moves it onto the host runtime, or §4 says a new `Listening` per start begins afresh.

QA (fima, r17):
  First verdict (1d8cf823da + its tests e0c0d065e5):
    QA p4a: VERDICT fail (changes). Tests committed as e0c0d065e5 on playground--p4a.
    
    VERDICT: fail
    
    VIOLATIONS
    1. plan P4a "variable names and statement starts ... recording build" / design §2.4 "library code as frames only" — a recording build must be a valid Definition and tell statements only in the person's frames. A struct whose field default holds a statement (`struct Sized { value: Int = if chosen() > 0: 1 else: 2 }`) builds a Definition its own validator refuses, and its run tells the struct's entry as a library frame that then tells a statement.
       repro:    npx vitest run --project quick src/compiler/recording.test.ts -t "field default"
       observed: validationIssues = ["function 0 (/pkg/main.Sized): it says where statements begin, yet lists no variables."]; stream has call{function: Sized, library: true} followed by statement{frame of Sized}
       expected: no issue; a statement only in an entry listing variables
       also:     npx vitest run --project slow test/sweep/slice-2.sweep.test.ts -t "combinations contexts.*recordedRun" (12 programs)
    2. design §2.4 "the language's own calls (awaiting, iterating, joining text) not at all" — a template's conversions and join are recorded as library calls.
       repro:    npx vitest run --project quick src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts -t "leaves out"
       observed: `${sum} of ${has}` tells /std/math.toString(3), /std/prelude.toString(true), /std/prelude.join([...], "") as library frames
       expected: only time.delay(wait), the one call written (operators, `in`, the loop and the await are left out correctly)
    3. plan P4a "references for a context, call or timer" / contracts §4 "a context, call or timer is a reference by id" — only a timer is one. A variable holding `rt.call("c") work(1)` is `Call{future id 32}` with no `of`; `runtime.run("r") work(2)` is a future with a library frame; `spawn other(3)` is a bare `{kind: 'object'}` with no id. No event of any stream I ran carries `of: context` or `of: call`.
       repro:    npx vitest run --project quick src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts -t "reference to that context"
       observed: {"kind":"struct","type":79,"fields":[{"kind":"future","id":32}]}
       expected: a future `of` {kind: 'context', name: 'c'} (events.ts FutureOf)
    4. plan P4a "values cut at a size" / design §2.4 "any other value is recorded up to a size and marked as cut" — a whole number is never cut.
       repro:    npx vitest run --project quick src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts -t "whole number"
       observed: `const huge = 7 ** 20000` is told with all 16,902 digits
       expected: cut and marked, as a text is at 400
    5. (minor) docs/arch/definition.md "Recording": "the same program". Listened to, a recording build's deep-recursion panic loses its trace.
       repro:    npx vitest run --project slow test/sweep/slice-6.sweep.test.ts -t "recursion-limit.ista recordedRun"
       observed: ending.frame "" (trace of 1 line or none) where the build's is "at /pkg/...recursion-limit.down (...:5:29)"; unlistened, the recording build's trace is whole
       expected: the panic's frame as the plain build shows it (P1b reads a panic's line from it)
    
    AMBIGUITIES (reported, not resolved)
    A. contracts.md §4 was not amended, and events.ts differs from it: `statement` carries {frame, at}, no `line` and no `changed`; a new `set` event is told wherever a variable MAY have been written, changed or not (one `await pending` tells `n = 0` five times; a call tells every closure-captured variable after it); `unwound` is new; `call` carries frame and parent. "The values it changed" is therefore left to the reader to diff, against values that are cut. Needs the lead's ruling and a contract amendment either way.
    B. "byte for byte what it was": over 295 conformance programs compiled at 1e6f2f3f and at HEAD, the built module, the release module, the emitted code and the Definition hash are identical in all 295; the encoded Definition's bytes differ in all 295 (format v31 -> v32). Also identical when a recording build of the same program is compiled first in the process. Whether the encoded bytes count is the spec's to say.
    C. "a library call as one frame": true where the person's code runs directly beneath (map). `xs.find(fn)` tells two library frames, find and findIndex (late, without inputs), so the stack has no hole.
    D. reports/p0.md lists as "still to build in P4a": type names in the debug information, and an event for a variable leaving scope. plan.md P4a names neither; neither is built. A shadowed or out-of-scope variable keeps its last value in the record.
    E. A call's future carries no id tying it to the session's `called { call }` (contracts §2), and a frame's chain of parents can pass through a frame that already returned (an async call outliving its starter). Both are P4b's to read; the contract says nothing of either.
    
    E2E TESTS ADDED (e0c0d065e5)
    - src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts: 2 passing (writes through a field, an index, a pattern, a `&` argument, a map loop; a variable another call wrote while its frame waited), 3 failing = violations 2, 3, 4.
    - src/compiler/recording.test.ts: 2 failing = violation 1.
    - test/sweep/checks/recorded-run.ts (+ row in checks.ts, `Observing.recording` in test/golden/pipeline/index.ts): every corpus program lowered to record and run listened to: Definition valid, one register per variable, the run shows what its build's does, each stream reads in order (frames told once and before use, nothing after a frame ended, statements and variables only in the person's entries). 401 programs pass, 13 fail = violations 1 and 5. About 85 s over the six slices.
    
    UNCOVERED
    - A library of another package (not std) told as frames: no kit builds a program with a linked package under a recording build.
    - The cost of recording (P0 measured 7 ms -> 53 ms per 1.04 M statements): not re-measured.
    - The stream after a runtime restart with another `Listening` function: debts.md item 2, P4b's.
    
    ROOT CAUSES
    - "Is this entry the person's code" has three answers from three inputs: lowering marks statements by the entry's module (`isRecorded`, the stand-in of debts.md item 1), lists `variables` only on entries written from a body, and codegen and the run read "library" off `variables` being absent. An entry of a root module not written from a body (a struct's defaults) falls between them: violation 1. One mark on the entry, written once, is the fix the debt already names; it is not deferrable to P1b's merge.
    - A written call is told by its syntax node's kind (`site.kind === 'Call'`), not by what lowering made it for, so whatever the language desugars at a call-shaped site passes for the person's: violation 2.
    - What a future is of is noted on the runtime's own future, while the std wraps it in `.ista` (`Call{result: _ended(_called(…))}`, `run` an async fn), so the id noted is never the one a program holds. Only timers have no wrapper, and only timers were tested: violation 3. A reference's identity is taken a layer below where values live.
    - The size limit is per kind of value (parts, text), not one budget every kind passes through, so each unbounded kind added later escapes it: violation 4.
    - What a statement changed is decided statically in codegen (every instruction that may write), which the contract's `changed` cannot be: ambiguity A. The events were reshaped without the contract being asked.

  Recheck (7c47f98302):
    p4a recheck: PASS, verdict approve recorded. 7c47f98302 settles all five: (1) struct-default entry is a frame alone, Definition valid; (2) template calls left out; (3) context told as ruled (rt.call of context, run via its frame`s of event, spawn by name); (4) Int past 400 digits cut to {integer, digits}; (5) recursion panic keeps its trace. Checked: recordedRun sweep row green on all 6 slices (414 programs), phase quick tests + typecheck green, plain build still byte-identical to 1e6f2f3f on 295 programs (module, release, code, hash). Added 9397348bbe: a test for the spawned instance`s name, which had none. Notes, no action needed now: a struct`s default entry is told with library: true though it is the person`s module; "a library call given a noted future gives one of the same" also marks e.g. a library async call given a timer as of that timer, whatever it does with it (P4b should know); ambiguities C, D, E from my first report stand unruled.

  Final recheck (bffdb4907b):
    p4a recheck: PASS, approve recorded. 34e70a4d64 + bffdb4907b touch only the recording runtime and its tests: a spawn handle is now its own Shown kind (instance, name cut as a text), found by the type`s role instead of "payload is a string"; the stream-keeping listener is one kit unit shared by the tests and the sweep row. My spawn test was updated to the new kind, same meaning. Checked: typecheck, phase quick tests (49), recordedRun on slices 1-2 (145 programs), all green. No compiler or codegen change, so the byte-for-byte result stands.

REVIEW (suno, r16):
  First verdict (efbc975177):
    REVIEW: phase P4a
    VERDICT: changes required
    
    A second witness, not an instruction: validate each point against the code and decide yourself.
    
    QUALITY — must fix
    1. No punning / DRY (one representation per meaning) — "this entry is told statement by statement" and "this program records" have no word in the Definition; five readers infer them from `variables !== undefined`: optimizer `isRecorded` (compiler/optimizer/index.ts), codegen `isRecording` + `recordsOf` (codegen/instructions/recording.ts), `sourcesOf` (codegen/program-debug.ts), validation (definition/validation/index.ts). Two functions named `isRecorded` (lowering/functions/recorded.ts, optimizer) answer by different rules. contracts.md §4 rules this out in words: entries are left unoptimized "because it records, not because they have names".
       Direction: one exported predicate beside `codeFunction` (definition/tables/functions.ts) that all five call; cleaner still, an explicit mark so `variables` is only names (it becomes "recording build + P1b's authored mark" when that lands — add that to the existing debts.md line).
       cost if unfixed: P1b's authored mark arrives as a second, disagreeing source of "the person's code"; every new reader copies the inline test.
    2. Contract (plan Process: "a phase that needs a contract changed asks the lead") — events.ts is not contracts.md §4, and contracts.md is untouched. §4: `statement { line, changed }`, `call { function, inputs, library }`, `return { value }`, `restored`. Built: `statement { frame, at }` + separate `set { frame, variable, value }`, `call { frame, parent?, inputs?, library }`, new `unwound`, `restored { kept }`; plus `HostBinding.recording({ name, durable })`, the `Recording` class (stream-side counters, frames, futures) living in runtime though §1/§4 give the stream to P4b, and names read from `ProgramDebug` `variables`. The built shape looks better than the contract's; the contract must say it before P4b forks.
       cost if unfixed: P4b and P1c's `steps`/`variables` protocol types are written against a shape that does not exist.
    3. DRY — `goesOn` (codegen/instructions/recording.ts) is `!endsBlock(i)` (definition/instructions/instruction.ts) plus `park`; `holdsCell` re-derives the cell-role test validation/parts/index.ts already spells inline. Call `endsBlock`; give the cell test one home in `definition/`.
    4. Deep modules / one owner — the stream's state has two writers: `Recording.calls` and `.futures` are public maps the `Recorder` sets and reads directly, and `callEnded(execution, durable)` takes a behaviour-selecting boolean the recorder carries (`#durable`) for a fact that is the stream's own (it is asked for by `{ name, durable }`). Let the stream know its kind and own its maps behind verbs (`frameOf`, `began`, `noted`).
       cost if unfixed: P4b, the stream's owner, inherits internals it must not touch but can.
    
    QUALITY — filed as debt
    none new (the `isRecorded` stand-in is already in debts.md).
    
    CORRECTNESS
    1. Question — a `for` begins where it stands and again as each pass takes its item; a `while` only per pass (checker/rules/flow/build/index.ts, loops.ts, statements.ts). So a `for` line is two consecutive steps before its first pass. Intended?
    2. Plausible — `capturedVariables` follows one `copy`/`move` hop, in instruction order, not a chain; a cell reaching a `closure` through two hops, or a copy placed after a back edge, leaves that variable's changes untold. Hold it with a test or resolve to a fixpoint.
    3. Nit — `beginStatements` rescans every start for every operation of a block; `starts` is ordered, a cursor does it.
    4. Done-when says "byte for byte what it was"; the tests assert absent marks and no `rec` in the text, and definition.md says the encoded bytes do change (v32, optional-field marks). Fine by me unreleased, but the lead should accept that reading in the plan.
    
    ARCHITECTURE DOC
    definition.md, codegen.md, runtime.md, reuse/*: accurate. contracts.md §4 (and §1's P4a/P4b line): stale, see 2.
    
    ROOT CAUSES
    - The Definition got the data of recording (`statement`, `variables`, `written`) but no name for the fact itself, so each phase reconstructs it from a side effect. One explicit mark removes finding 1 and the validation rule tying statements to variables.
    - The contract file was treated as the lead's to read, not the owner's to amend: a better event shape was found while building and went into code only.

  Recheck 1 (1d8cf823da):
    REVIEW: phase P4a recheck (1d8cf823da) — VERDICT: approve with debt. A second witness: validate and decide yourself. Findings 1, 3, 4 and correctness 2, 3 are fixed as asked (isToldByStatement the one reading, endsBlock/hasRole reused, Recording private behind verbs and knowing its kind, capture reach to a fixpoint with a test, cursor over starts); 2 and the for question are answered by the lead. One new debt, appended UNCOMMITTED to docs/work/playground/debts.md in the p4a worktree, commit it with the phase: recordingOf keeps stream state in a module-level WeakMap keyed by the identity of the host Listening function (Local reasoning: hidden shared state), so a host reusing one function across starts continues old counts and frames; P4b either moves the map onto the host runtime holding the binding, or contracts.md §4 states that a new Listening per start begins a stream afresh. Not blocking.

  Recheck 2 (1d8cf823da..9397348bbe):
    REVIEW: phase P4a recheck 2 (1d8cf823da..9397348bbe) — VERDICT: changes required (two small ones). A second witness: validate and decide yourself.
    Good: `written` now said by the flow (contract carries meaning, lowering no longer re-derives it from the site kind), `recorded` decided once on the context, the corpus sweep.
    MUST FIX
    1. No punning + the size rule — shown.ts `extern` case: `typeof value.payload === "string"` is read as "the name a spawned instance handle holds". Any extern with a string payload gets it: `hostStore` ("host"), and a handle decoded from JSON (stdlib/json/natives.ts decodeHandle → externValue(type, payload)) whose payload is an arbitrary text, told whole, past the 400-character cut every other text obeys. Ask what the handle is through definition/values/instance-handles.ts (the one home of that shape) instead of the payload JS type, and pass the text through the same cut.
    2. DRY (tests are code) — the listener that keeps a stream per `name durable|live` and truncates at `restored` is written twice, verbatim: recording.test-kit.ts `recordedProgram` and test/sweep/checks/recorded-run.ts. One helper in the test-kit, both call it (and add it to docs/reuse/testing.md).
    FOR THE LEAD
    3. Contract moved again: `of` event, `Shown.integer`, `object.name` are not in contracts.md §4 as amended; P4b folds every event kind.
    QUESTION, not blocking
    4. Recorder.start gives a library async call the matter of the first Future among its direct inputs: `futures.timeout(contextFuture, limit)` reads "of context" while its frame also says `of timer`. Intended reading? If so say in events.ts that a derived future carries its source matter; `race`/`allSettled` (array input) get none, which is an asymmetry a reader will meet.
    NOTE
    5. 7c47f98302 carries a structural extraction (rebound-calls.ts) inside a behaviour fix (clean-dev B.5); nothing to do now.
    ROOT CAUSE: 1 and 4 are the same move — reading a meaning off a runtime shape (a string payload, a Future among inputs) because the value does not carry it; where a home for the meaning exists (instance-handles.ts), ask it.

  Recheck 3 (34e70a4d64):
    REVIEW: phase P4a recheck 3 (34e70a4d64) — VERDICT: approve. A second witness: validate and decide yourself. Both must-fixes are done as asked: an instance handle is its own `instance` variant, decided by the type role and read through instanceNameOf, its name through the one text cut; keptStreams is the one listener, in the reuse index. The matter a derived future carries is now stated in events.ts. Nit, fix when next there: in events.ts the doc block of `Shown` now sits above `CutText`, so it documents nothing. Still the lead`s: contracts.md §4 needs `of`, `Shown.integer` and `Shown.instance` before P4b forks.

  Recheck 4 (bffdb4907b):
    P4a recheck 4 (bffdb4907b): approve. The nit is fixed; nothing else changed.

RISK:
  - The `hook` wrapper (a stack running out inside a recorder hook is said again from its call)
    covers the hooks compiled code calls and `native`; `resumed`/`settled` are not wrapped.
  - `Recording`'s map of what each future is of grows for the stream's life.
  - 7c47f98302 carries one structural extraction (`functions/code/rebound-calls.ts`, for the
    400-line limit) inside a behaviour fix.

AFTER THE REPORT — the task branch merged in (p1a, p1b, p1d, p1e), the debt paid:
  - The `isRecorded` stand-in is gone: an entry is recorded where its header is `authored` (P1b's
    mark) and it is written from a body; `isToldByStatement` reads `authored` and `variables`;
    validation refuses variables on an entry not authored. Debt ticked.
  - P1b's mark covers function and nested entries only, so a context constant's accessor and a
    constant's initializer are no longer told (the accessor noise of PLAN IMPACT is gone with it).
  - contracts.md §4, to amend: what a future is of is no shape of the record's own any more but
    P1b's `WaitCause` (`run/executions/waits.ts`, read by `causeOf`, the one reading a wait uses
    too): `{ kind: 'timer', until }`, `{ kind: 'instance', instance }` (was `context, name`),
    `{ kind: 'call', extern }` (was a bare `call`). An end watch's future (`instance.result()`)
    is of its instance for free. The record's own map of futures is deleted (the growth risk too).
  - Moved for the folder limit after the merge: `run/compiled/traces.ts` and P1b's
    `code-owners.ts` now sit in `run/compiled/traces/`; `Run.filling` is inlined in
    `run/capabilities.ts` (run.ts was over 400 lines merged).
  - Not this phase's: `npm run knip` reports `@fontsource-variable/inter` unused in
    `examples/package.json`, from a merged phase.

REOPENED — plan.md "Library lines", the record half:

SHIPPED:
  - A recording build tells a library's statements and variables as the person's; the std's stay
    untold. A step's, a moment's and a frame's site is the line that really ran, library or not,
    and says whose it is. A library's files reach the page read only in both modes.
  - One mark, `written`, on a code entry (Definition v33, run tables v12) in place of P1b's
    `authored`: written from a body in the program's own packages, never code lowering built.
    Whose it is comes from its module alone (`ownerOf`, `foundation/language/names/code-owner.ts`).
  - Tests: `playground/session/record/library-lines.test.ts` (a library's statement in the record
    with its own site; a wait made in a library with that library's site),
    `run/compiled/recording/library-code.test.ts`, `host/boundary/sites*.test.ts`.

DEVIATED (lead's ruling, hcom #228328): `whose: 'author' | 'library' | 'std'` on FrameShown, the call
  step and the call event, in place of `library: boolean`; Site and files keep `library?: true`.

PLAN IMPACT (P5b; contracts.md §7.1a is exact):
  - `Site.library?: true` and `BuildMade.files[].library?: true`, `BuildShown.files[]` alike.
  - `whose` on `FrameShown`, a `call` step and a `call` event.
  - The page works as it did: `isStop` and `linesOf` (`playground/view/history/steps-read.ts`) skip a
    library's statements. That is what P5b's walk and toggle change.
  - Already visible: a library's frame shows in the call stack and links to its line.
  - Superseded above: "library code as frames only", and P1b's authored mark.

DEBT FILED (debts.md, older than this task, the lead's to place): a linked package's file list is kept
  until the root's manifest or lockfile changes (`layoutOf`, `src/editor/lsp/project-loader.ts`).

CHECKED: root typecheck, biome, cohesion, citations, the tests of what it touches; QA ran `recordedRun`
  on all six sweep slices after the rework.
  Not run after the rework, by the lead's order: the rest of the slow tier but the release size, a
  full verify.

QA (fima, r17), recheck at b24519b3be:
    p4a recheck (library lines): PASS, approve recorded. No production defect found.

    Judged against plan "Library lines" (P4a's part) and contracts §4, §7.1a: a library's statements, variables, waits, logs, delegations and extern calls stand on the library's own line with `library: true`; the std tells no line; frames say `whose`; library files are listed in both modes.

    Fixed, a test of yours these commits made flaky: trace-lines.test.ts "reads back each frame it wrote" failed whenever a random module name began with `/`, since the site now says `library: true` (counterexample module "/", seed -1353388530). The product is right; the property now states whose each module is.

    Added: recording/library-code.test.ts, which nothing covered: a library calling the person's block back, a library struct's default told as a frame alone, a library stretch that failed after a save and ran again told once.

    Checked: typecheck, layers, biome on src/runtime/run/compiled; quick tests of runtime, definition, playground (both), ista dev, goldens (1,444 passed, the one failure is the property above, fixed since); recordedRun on all 6 slices.

    Plain builds, 295 programs, 2b39dd732c vs HEAD: emitted code identical; built and release modules and the hash differ in all. In the one build I diffed, the only causes are the mark's rename and run tables v11 -> v12.

    For you, wording only: contracts §4 ends "a plain build's emitted code, run tables and program hash are what they were", while the same section says run tables v12. Only the emitted code is unchanged now.

    Not checked: P5b's part (walk, toggle, rows, browser test), and the slow tier beyond the recordedRun row.


  Recheck at 53c2bd31f9:
    p4a recheck at 53c2bd31f9: PASS, approve recorded. Since my last verdict only my own test commit and two docs commits; no code moved, so nothing was re-run. contracts.md §4 now matches what I measured (emitted code unchanged, formats and hash new), and the report states my checks correctly. The recordedRun sweep that suno asks for before the merge ran green on all 6 slices at b24519b3be, the last production commit.

REVIEW (suno, r16):
  First (24c7c36fe1):
    REVIEW: phase P4a, reopened for Library lines (a79e1e5293, 24c7c36fe1)
    VERDICT: changes required

    A second witness, not an instruction: validate each point and decide yourself.

    QUALITY — must fix
    1. Derive, never mirror / illegal states unrepresentable — `library` on a Definition entry and a run-table entry is a second mark for what the entry's `module` already says. `authored` = written from a body + root module; `library` = written from a body + linked module. Run tables keep module ids in every build (`isProgramCode` and `sites.ts` already read them), so one mark, `written`, plus `isLibraryModule(module id)` says all of it.
       Goes away: the never-both validation rule and its test, the two-way OR in `isRecorded` and `isWrittenEntry`, the second field in both formats, two spellings of "whose" (a mark for frames, the module's name for sites).
       The rejection noted in functions.ts (a name on every author's entry in a release) does not apply: `written: true` replaces `authored: true` one for one. Cheapest now, while v33 / v12 are unmerged.
    2. No punning — `library` means two things, on one object. `Site.library`, `files[].library`, the entry mark: a linked package's. `FrameShown.library`, `RecordedStep` call, `RecordEvent` call: "not the person's", the std included. So `FrameShown { library: true, site: undefined }` is a std frame, or a library's before its first statement or after the ring dropped its line (`stream-steps.ts` sets `at` undefined), and a reader can't tell. Say `authored` on the frame and the call event (the word `isAuthored` already uses), or whose it is in three values. contracts.md §7.1a blesses the two meanings, so this is the lead's to agree; P5b is about to build on it.

    CORRECTNESS — must fix
    3. A wait made in a library is still dropped when a context runs the library's function directly: `waitsOf` (executions/waits.ts) requires an authored frame in the chain (`led`). Reproduced through a session: `await runtime.once("job") work(4)`, `work` an `ista async fn` of `/lib/kit/api` awaiting `time.delay(1s)`. The context stays `running` with `waits: []` and never returns; the same program with `work` in `/pkg/main` returns. With `led` removed (patched in memory only) the library's returns too. The gap predates this commit, but "a wait made in a library with that library's site" is this change's done-when. `own` already excludes the job loop as long as that loop is all std code, so the fix looks like deleting `led`; I did not run the suites with it removed. Add this case to library-lines.test.ts.
    4. That same context is never named: `StatementRecord.#names` returns early on `event.library`, so `contexts.get("job")` has no `function` and no `input` (person's own `work`: `/pkg/main.work`, input 4). Reproduced, with and without fix 3. `soleCalls` does find the library's function; only the early return drops it. It is the punning of 2 in practice: the test wants "the std's", not "not the person's".

    NITS (same pass)
    - recorder.ts banner is garbled: "when its call was written (`calls` (`calls`, said by…".
    - Stale words: `Wait.. at the author's nearest line` in docs/reuse/runtime-and-persistence.md; "A statement of the person's code began" in record-protocol.ts; "library frames… each with no line of its own" in statement-record.test.ts (they are the std's).

    QUALITY — filed as debt
    none

    ARCHITECTURE DOC
    Accurate for what is built; definition.md's "two marks, never both" goes with 1.

    ROOT CAUSE
    Whose code something is has three answers (the person's, a library's, the std's), and the code still asks it as yes/no questions, each site choosing which two to merge: `library` merges two one way on a frame and another on a site, `led` and `#names` kept the old "authored or not". One mark plus the module, read as three values in one place (code-owners.ts), makes each reader say which it means.

    Checked: the focused tests (library-lines, sites-through-libraries, references, recording) pass, 52 of 52. Not run: the sweep, the slow tier, verify.


  Recheck 8 (71f6bafb5c):
    REVIEW: phase P4a recheck 8 (101cb431cc, 71f6bafb5c) — VERDICT: approve. A second witness: validate and decide yourself.
    All four findings are fixed at the root: one `written` mark, its module saying whose (the never-both rule is gone); `whose` in three values on the call event, step and frame; `led` deleted; `#names` skips the std alone. My own reproduction now returns, named `/lib/kit/jobs.work`-style with its input, and library-lines.test.ts holds the case. contracts.md §7.1a says why a site keeps `library?: true` and a frame `whose`; I agree with that.
    NITS, not blocking
    1. compiler/program/module-ids.ts `isStdModuleId` tests the `/std/` prefix itself, beside `ownerOf`, now "the one reading": it can be `ownerOf(id) === "std"`.
    2. Five files import from definition/tables/functions.ts twice, a type and a value (recording.ts, program-debug.ts, optimizer, record-names.ts, validation/index.ts), where one import stood before.
    3. docs/work/playground/contracts.md §1 still says "the authored mark (§5)".
    Checked by me: runtime/run, boundary, record, protocol, runner and validation tests (393), the playground suite from the root (561), biome on the changed files: all pass. Not run: the corpus sweep, typecheck, the slow tier. The sweep matters here, since it alone checks `whose` and library statements over every program.

  Recheck 9 (70a80431be):
    REVIEW: phase P4a recheck 9 (b24519b3be, 42117bd4f4, 70a80431be). VERDICT: approve. A second witness: validate and decide yourself.
    All three nits are fixed: isStdModuleId reads ownerOf (the same prefix test, so no change in behaviour), the split imports are one, contracts.md §1 names the mark of written code. The §4 line is now true: emitted code as it was, formats and hash new. The new tests cover what was thin: a library around a block of the person`s, a struct`s default, a library stretch failing after a save and run again. No new findings.
    Checked by me: runtime/run/compiled, session/record, playground/build, compiler/program, recording, validation and codegen tests (313 pass), biome on the 8 changed TypeScript files. Not run: typecheck, the slow tier, the corpus sweep; the sweep should run before merge.

RISK:
  - The full verify before the merge is the first run of the other slow tests over the reworked mark.

REOPENED AGAIN — a call made inside a library says the person's line too:

SHIPPED:
  - The page's `call` event says `authorSite` beside `site`: the person's own line that led to the
    call, beside the line that really made it. Calls, To answer and the Database panel show and
    link it, through the kit's one `CallLink`. An await, a save, a log, a step and a frame stay at
    their real line.
  - Runtime: `HostCall.authorSite()`, `Delegation.authorSite`; a delegated job's call takes its
    `delegate`'s.
  - Tests: `host/boundary/sites*.test.ts`, `playground/session/run/calls.test.ts`,
    `playground/panels/calls/calls.test.tsx`, the Database panel's, and line assertions in the two
    nightly tests of the shop.

DEVIATED: `authorSite` is always told, not only where it differs from `site`, so an absent one means
  one thing: no line of the person's led to it (or a release build).

PLAN IMPACT (contracts.md §7.1a): `authorSite` is required on a `call` event, in fixtures too.

DEBT FILED: none.

CHECKED: typecheck of the root, playground and examples; biome, cohesion, citations, layers; the quick
  tests of the runtime, the playground, `ista dev` and the ORM's host. Both nightly tests were run:
  - `examples/orm/shop/dev-playground.slow.nightly.test.ts` passes.
  - `examples/orm/page/page.nightly.test.ts` fails on this branch, on the outdated words p5b repairs
    ("No tables yet"); with those words repaired in a temporary copy it passes, line assertions too.
  Not run: a full verify, the rest of the slow tier.

QA (fima, r17):
    p4a recheck (authorSite): PASS, approve recorded.

    Judged e27ff07931 and a8b1b1c117 against contracts §7.1a. A call says the person's line beside the line that made it; a job's call takes its `delegate`'s; Calls, To answer and the Database panel link it through the one CallLink; a release build says neither. `Site` itself is unchanged for waits, saves, logs, steps and frames. The pacing changes in the range are P1c's, already judged there: only their tests were run.

    Added: calls.test.ts, a library's job that calls again after a wait of its own still takes its `delegate`'s line, not the line `main` awaits at. It holds; nothing covered it.

    AMBIGUITY, not blocking, yours to word: §7.1a says authorSite is undefined for "a context running a library's function alone". As built that depends on whether the library waited first:
      `await runtime.once("job") sentOnce("alone")` in the person's main, sentOnce a library's
      - it delegates at once: authorSite is that line of main (the block given to `once` is theirs and still on the stack)
      - it waits 1s, then delegates: authorSite is undefined, and the row shows the library's line
    So the same program line is shown for one call and not for the other. It follows from "up its stack as a trace reads one", but the example in the contract is only true of the second.

    Checked: typecheck (root, playground), layers, quick tests of runtime, playground (both), ista dev, the ORM example: 1,489 passed. Not run: the recordedRun sweep and plain-build comparison (no compiler, codegen or recorder change since they were green), and the two nightly tests this commit edits (examples/orm page and dev-playground).

  Recheck at 4ef4e2d1a4:
    p4a recheck at 4ef4e2d1a4: PASS, approve recorded. Only the contract wording and my own test since my last verdict; no code moved, nothing re-run. §7.1a now says what I observed in both cases (the line of the `once` until the library first waits, none after), so the ambiguity I reported is settled. No test holds that pair: I saw it in a throwaway probe.

REVIEW (suno, r16):
    REVIEW: phase P4a recheck 10 (e27ff07931)
    VERDICT: approve. A second witness: validate and decide yourself.

    Sound: `site` keeps its one meaning and `authorSite` is a second fact with its own name, always told, so absent means one thing. `nearestSite` stays the only placing rule, `writtenBy` replaces the yes/no `own`, `Told` reuses `Delegation`, and `CallLink` is the only reader of the pair: no panel links a call by `site` any more.

    My own probe, beyond your tests: a library that waited before its call, a block of the person's run by a library that waited, and a library's future held in a variable. The first two say the person's line of the call. The third says the line of the `await`, not the line that made the future.

    NITS, not blocking
    1. contracts.md §7.1a says "the nearest line of theirs up its stack". For a future made on one line and awaited on another that is the `await`'s, so several futures awaited together would likely share one line (I ran one future, not several). It fits how traces read; one clause there would stop a reader taking it for a bug.
    2. The pair always travels together: NativeContext, HostCall, Delegation, Told, the page event, and two parallel `??` in calls.ts. Each sited delegation and call also captures and parses the whole stack twice. If a third line or reader ever comes, one reading that gives both is the simpler shape. Not worth a change now, so I filed no debt.

    Checked by me: runtime boundary and run, playground session, runner, protocol and page tests (366 pass), the playground suite from the root (570 pass), biome on the 26 changed files.
    Scope: I read e27ff07931 only. The merge under it (2ac90007be, p1c) was not named in your request and I did not review it; the tests above ran on the merged tree.
    Not run: typecheck, the slow and nightly tiers, the corpus sweep. This commit changes two nightly tests (orm page, dev-playground), so they need a run before merge.

  Recheck 11 (4ef4e2d1a4):
    REVIEW: phase P4a recheck 11 (a8b1b1c117, 512978a80e, 4ef4e2d1a4)
    VERDICT: approve. A second witness: validate and decide yourself.

    No code changed. The contract now says what a reader would have taken for a bug, and it is true: my probes give the `await` line for a library's future that waited, and for `once("job") twice("x")`, `twice` a library's, the `once` line for its first call and none for its second. The new test covers a job calling again after its own wait.

    QUESTION, not blocking: that last case shows up on the page as two rows from one library function, one linking the person's line and the next the library's. It is documented, so I take it as chosen. The first case has a test (a job keeps its `delegate`'s line); this one is held by the contract's text only.

    Checked by me: session/run tests (61 pass), biome on the changed test file. Not run: typecheck, the slow and nightly tiers, the corpus sweep. The two nightly tests e27ff07931 changed still need a run before merge, unless you have run them.

RISK:
  - In a context running a library's function alone, a call before the library's first wait names the
    person's `once` line and one after it the library's: the contract says so, no test holds it.
  - p5b's version of the page's test drops the assertion on the purchase's line: keep this branch's.

---

REOPENED: the observer (plan.md § P4a, design-observer.md) — f48441b548, D14 e2ccf27102, D5 and D6 2d8d7ac887; P5h merged in

SHIPPED:
  - One folder, `src/runtime/observer/`, holds all a host that watches its runs may hear; one
    registration, `HostBinding.observer`, takes the place of `sited`, `recording` and three reports.
  - Lint refuses the playground an import of the run's insides (`playgroundRuntime` in
    `dependency-layers.mjs`), and its session, page, record and history anything of the runtime but
    the observer. `test/playground-layer.test.ts` shows both.
  - Nothing done unobserved: a run has a recorder only where somebody listens, and what its segments
    did only where a host watches (`recording-unheard.test.ts`).
  - A recording build is marked `recording`, in its Definition (v34) and run tables (v13).
  - `whose` on a site and on a build's file, in place of `library`.
  - A wait on a timer tells its future's id, so two timers of one instant are two.
  - What a start gave is shown at ten times a variable's size.
  - `readBack` clears what it holds whatever was told; `Shown` is dispatched exhaustively; which
    entries show a frame is decided once; one of the two `inDeclaredOrder` is `asDeclared`.
  - D14: a write is found by the ownership analysis. D5, D6: one home for spelled names and one for
    the schema dialect, its `$ref` spelling included.
  - Found by P5h, paid: a trace line whose path holds an unusual line terminator is read back.
REFUSED, accepted by the lead: Q2-a, Q2-b, `awaitsJob` in the snapshot, `FlowBlock.starts` and
  `written`, `_delegated` and `_jobBegan`.
LIMIT (D14, as before): a write through an alias read by a call, or by another variable sharing the
  struct, is not told under the other's name.
CHANGED BESIDE THE PLAN:
  - A log of a job served while no start runs is told `by` a start named `playground`, no context of
    that name. The words shown are the same.
  - A plain build under an observer shows no returned value: a recording build alone does.
PLAN IMPACT: the page's `Awaited` does not carry the timer's `future` yet; P5f takes it.
DEBT FILED: none.
COST, instructions per unit against main (0960a86ece); before is 975c8b9180. The timer and plain rows
  are medians of 7 with main against its own copy as control (+0.04%); the native row is a median of 5
  without it.
  | row | before | now |
  |---|---|---|
  | native call | +1.8% | 0.0% |
  | await on a timer | +1.5% | +0.36%, +0.39% (two sessions) |
  | plain async await | +1.3% | +0.33%, +0.64% (two sessions) |
  | commit | no reading | no reading: the control itself differs by 1.1% |
  The two awaits are over the plan's first limit of 0.3%, with no line found that costs it: the resume and end hooks, and the
  new fields, removed alone, change either row by 0.04 points at most.
  RULING (lead, #234107): accepted, with no bisect; the limits are now 0.3% for a native call, 0.7% for
  an await, and the measurement's spread for a commit.
CHECKED on the merged code: quick suite, 15,603 passed and one failed; sweeps, `src/live`, `src/runtime`
  and two more slow files, 6,863 passed; typecheck of the root and playground, biome on the files
  touched, cohesion, citations, layers. Lint fixes in three files came after the suites.
  The failure is `src/formatter/comments/comments-anywhere.test.ts`, a rare random case in code this
  branch does not touch: seed -963207132, path "39:0", sent to the lead.
NOT RUN: the nightly tier, full verify.

REVIEW (suno, r16):
    REVIEW: phase P4a recheck 12, the observer (e2ccf27102, 2d8d7ac887, f48441b548, merge 34893ba5a3, f41666036a; I also read 61c148ac9b)
    VERDICT: approve. A second witness: validate and decide yourself.

    QUALITY: nothing to fix before merge.
    - One registration and one folder replace five optional switches, and "nobody listens" has one spelling: the value is absent.
    - `recording` on the Definition ends the punning on `variables`; validation holds the two together both ways.
    - D14 deletes a second walk of borrows instead of extending it. The schema dialect has each writer beside its reader.
    - `whose` on a site ends the last yes/no reading of whose code it is.

    NITS, not blocking
    1. Two comments name members that are gone: boundary/host-natives.ts (`HostReports.delegated`) and host/instances/commits.ts banner (`HostReports.committed`). Both are `RunObserver`'s now. `citations` reads docs only, so nothing catches them.
    2. observer/traces.test.ts, on `owned`: "a linked package's alone says `library`" is the old shape; every site says `whose` now.
    3. `LogRecord.instance` became `by`, which any host reads (`reports.logs`, an activation's `logs`), not only one that watches. website how-to/observe.md says `instance` names the writer and, in the same paragraph, that a host of your own gets these records as `logs`: there it is `by.name`. One clause fixes it.
    4. programs/run-seams.ts takes `world` and `isApart`, and its one caller derives the second from the first (`world !== this`). Fine as it is; just don't let a second caller pass them apart.

    COST: the two awaits are over the plan's first 0.3%, and the lead raised the limit to 0.7%. I did not measure anything myself.

    ARCHITECTURE DOC: runtime.md's observer section matches the code.
    ROOT CAUSES: none.

    Checked by me, on the merged tree: runtime, src/playground, definition, codegen, optimizer, recording and layer-rule tests (1,204 pass, 17 expected failures); the root vitest run filtered by "playground" (783 pass); typecheck; the layer rules; citations; biome on the changed .ts files of src and test (151).
    Scope: the P5h and P5g commits in your list have their own reviewers' approvals, so I did not re-review them; of the merge I read the hand-resolved parts under src, up to session/breakpoints, not those under playground/.
    Not run: the corpus sweep, slow and nightly tiers, verify. Your report has the sweep passing, with the last lint fixes made after it.

  Recheck 13 (82dea76cbc):
    REVIEW: phase P4a recheck 13 (82dea76cbc, with ed9e42c0f1 and 61c148ac9b). VERDICT: approve. A second witness: validate and decide yourself. Nits 1 to 3 are fixed, and you also caught the `logs` row in runtime-api.md, which I had missed. The cost table says what was measured, the limits as ruled and what was not found. No code changed, so I ran only biome on the three changed TypeScript files. No new findings.

  Recheck 14 (a66be20723):
    REVIEW: phase P4a recheck 14 (a66be20723). VERDICT: approve. A second witness: validate and decide yourself.
    The right test in the right place: a recording build with no observer is now held to the same output as the plain build over the whole corpus, in the check that already lowers it, with no second harness.
    Checked by me: the sweep narrowed to tests named "record", 406 pass over all six slices; biome on the file. Not run: the sweep's other checks, the rest of the slow tier, the nightly tier, verify. No new findings.

QA (fima, r17):
    p4a recheck (the observer): PASS, approve recorded.

    Judged P4a's own commits against design-observer.md and plan § P4a: f48441b548, e2ccf27102, f41666036a, 82dea76cbc, plus the merge. The files/tabs/sizes, breakpoints and other phases' commits in the range are theirs: I only ran the quick tests that cover them.

    Done-when, one by one:
    - lint refuses `runtime/run/**` from the playground, shown by a test of the rule: yes (test/playground-layer.test.ts).
    - a recording build with no observer makes no recorder and collects nothing: yes (recording-unheard.test.ts).
    - two timers of one instant tell two ids: yes (reports.test.ts).
    - the recording tests and sweep pass: yes.
    - cost: NOT VERIFIED by me. I took your measurements and the lead's ruling (#234107: 0.3% a native call, 0.7% an await, a commit inside the spread) as given.

    Added: every hook of a recording build is now `rec?.`, a path only one small program ran. The recordedRun sweep row now also runs each corpus program's recording build with nobody listening and holds it to its plain build's result. Green on all 6 slices (414 programs); the row takes about 70 s in all.

    Checked: typecheck (root, playground), layers, biome on src/runtime, src/codegen, src/definition; quick tests of runtime, definition, codegen, playground (both), hosting, live, cli, goldens: 2,094 passed. Plain builds, 295 programs, 4ef4e2d1a4 vs HEAD: emitted code identical; modules and hash differ. In the one build I diffed the causes are run tables v12 -> v13 and 3791fdd905 marking start wrappers untraced, which leaves a panic's trace as it was.

    Docs, not blocking: design-observer.md cites decisions.md for the cost ruling, and plan.md here still says 0.3% for all three. Neither file on this branch holds the ruling; check it arrives with the task branch.

    Not run: the rest of the slow tier, the nightly tier.

RISK: what the last fractions of an await's cost are is not known (COST above).
