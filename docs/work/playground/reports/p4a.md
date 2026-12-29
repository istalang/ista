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
