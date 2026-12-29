---
description: what the statement record spike ran and found — a build that records statements, changed variables, calls and waits, for main and for contexts, its cost and its cap — read before building P4a, P4b, or the nearest-line rule of P1b
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, spike]
---

# Spike 5: the statement record and its cost

Scratch: `S=/private/tmp/claude-501/s/135030569812/scratchpad/spike-5`. Patch: `$S/recording.patch` (34 files under
`src`, +590 −18). Scripts run as `node --import $S/repo/scripts/ista-text-hook.ts $S/<script>`.

## 1. Verdict per question

| # | Verdict |
| --- | --- |
| 1. Debug information | **Held as designed.** Today: a span per instruction, function names, module line starts. Missing: statement starts, variable names with their registers. Which variables a statement changed is derived in codegen, never stored. |
| 2. Recording build | **Held.** `main` and `requestLeave` recorded in order with lines, values, calls and returns. A resume does not run statements again. **Must change:** a segment that failed and runs again is recorded twice, so the record needs a "back to the last commit" event. |
| 3. Library as frames | **Held** for the stack, at steps and at waits. **Must change:** (a) calls the language makes by itself (`onAwait`, `iterate`, text joining) must be left out; (b) the nearest-line rule fails for a call a library **delegates**: it runs as a job in another run, with no frame of the person's code on its stack. |
| 4. Values | **Held** for references. **Must change:** values are cut at a size (64 parts here); whole copies of a 10k array took 78 times longer. No value printer exists in the runtime. |
| 5. Waits of `main` | **Held, with a change:** the kind must be resolved when asked, not when the wait begins. A wait on a delegated call shows as "other" without the job link of 3(b). |
| 6. Cost | **Always recording is affordable; the record must be capped.** Not sampled. |
| 7. Byte for byte | **Held**: 8 modules compared, identical. |
| 8. Layer | **Lowering marks, codegen hooks, the run receives.** §3. |

## 2. What was run

**Leave request, `main` and both contexts** (`leave-run.ts`, output `$S/leave.out`; lines count from 0):

```text
=== leave-reza
f7 {"line":24,"column":2}
f7     reminders = 0
f7 {"line":26,"column":4}
f42 CALL /std/time.delay(Duration{value: 172800000}) from f7
f42 RETURN /std/time.delay = <future#33 {"kind":"timer","until":"173800000"}>
f7     reminder = <future#33 {"kind":"timer","until":"173800000"}>
f7 WAIT requestLeave {"line":27} on other(/std/runtime._decoded) | {"kind":"timer","until":"173800000"}
commit
f7 resume
f7 {"line":30,"column":8}
f7     reminders = 1
...
f453 CALL /pkg/leave.finish(LeaveRequest{…}, Decision{approved: false, by: "ann", note: None}) from f7
```

**A context read back from its snapshot at each activation** (`resume-run.ts`, `$S/resume.out`). The frame keeps its
identity (`f16` throughout), because an async frame is keyed by its execution's id, which a snapshot keeps. Statements
before the wait are not run or recorded again. When a host's `managerOf` threw, the activation wrote nothing and the
next one recorded the same statements again:

```text
restored / f16 resume / line 30 / reminders = 1 / line 31 / CALL managerOf("sara")        <- threw
restored / f16 resume / line 30 / reminders = 1 / line 31 / CALL managerOf("sara") / RETURN "boss-of-sara"
```

`restored` is told whenever a run is read back, also when nothing was lost. An activation writes its commits as one
batch, so "last commit" means the store's last write.

**Standing at a wait, library frames included** (`leave-run.ts`, read off live executions, no record needed):

```text
main        /pkg/leave.main:20 on context leave-sara
main        /std/runtime._ended:185 on context leave-sara <- run:219 <- once:236 <- /pkg/leave.main:20
leave-sara  /std/runtime._decoded:282 on other <- /pkg/leave.requestLeave:28 <- /std/runtime._begun:251
```

When `main` began that wait, `once` was still opening its runtime, so the same wait read "other" then.

**Nearest line, from today's traces** (`where.ts`, a probe calling `run.traces.here()` in the extern binding;
0.04–0.4 ms each):

```text
/std/log.write in leave-sara          at /std/log.info <- at /pkg/leave.requestLeave (24:3)      right
/pkg/leave.askManager in main         at /pkg/leave.askManager (9:22) <- requestLeave.lambda (23:34)
```

- The extern's own entry comes first and is in the person's module, so "first frame of the person's module" gives the
  declaration. Entries lowering built with no body must be skipped.
- A delegated call reports the instance `main`, not `leave-sara`: jobs are served in the run that opened the runtime.

**A delegated call inside a library** (`libcall.ts`; `dblib` is a local module standing in for a package):

```text
/pkg/dblib.write in main
at dblib.write <- dblib.save.lambda <- runtime.delegate.lambda <- _runJob <- _serveInstance
```

`order`, whose line `await save(item)` led to it, is nowhere on the stack. Following the recorder's own parents gives a
wrong line instead: `main`'s. This is the ORM's case: `examples/orm/library/running/` delegates its statements.

**The whole conformance suite with every program recorded** (a copy of the patched repo, since deleted, that records when `ISTA_RECORD=1`;
`npx vitest run --project quick --bail=0 test/conformance`): 28 files, 4,878 tests pass, as without recording. It found
three bugs of the patch first (§6).

**Byte for byte** (`diffs.sh`, `ex-build.ts`, `cmp`): `leave`, `loop`, `heavy` as debug and release builds; the ORM shop
(2,057,531 bytes) and FormBuilder's order demo (941,787 bytes) as debug builds. All identical. `hosted-app` was not
compared: my script did not find its entry.

## 3. What the contract must say

**Layer.** Lowering emits a `statement` instruction and lists the variables. Codegen turns it into hooks and adds a hook
after each instruction that may change a variable. The run's `Recorder` receives them. Rejected:

- *Codegen alone:* it cannot tell where a statement starts; spans repeat and jump back (earlier research, confirmed).
- *Lowering alone, with value-reading instructions:* reads lengthen lives, and the ownership verifier and every
  analysis would have to know them.
- *The run alone:* it never sees a plain function or a statement.

**Definition** (a recording build's only):

```ts
{ kind: 'statement' }                                        // its span starts where the statement does
variables?: { name: string; register: number }[]             // on a code entry of the person's code
```

A present `variables` says three things at once: the entry is the person's, the optimizer leaves it alone, and codegen
records its statements. An entry without it, in a recording build, tells its frame only.

**The person's code** is decided as the entry is lowered: its module's package is the root package
(`packageOfModule(module) === rootCopy`) and it was written from a body. The Definition holds module ids only, so this
must be decided in lowering or repeated from the id's spelling.

**Events** (`f` a frame's number in its stream, `fn` a function index, `pc` an instruction index that the debug
information turns into a line):

```ts
type RecordEvent =
  | { k: 'enter'; f: number; fn: number; parent?: number; args: Shown[] }
  | { k: 'leave'; f: number; value: Shown } | { k: 'stop'; f: number }
  | { k: 'extern'; f: number; fn: number; args: Shown[]; gives: Shown }
  | { k: 'step'; f: number; pc: number }
  | { k: 'set'; f: number; v: number; value: Shown }         // v: position in the entry's variables
  | { k: 'wait'; f: number; pc: number; at: bigint } | { k: 'resume'; f: number }
  | { k: 'commit' } | { k: 'restored' };                     // restored: drop what follows the last commit
```

- A panic leaves its frames with no `leave`, so the state at the end is the stack where it stopped.
- **One stream per run identity:** `(instance name, durable or live)`. An activation serves a context's jobs in a live
  run of the same name, so the name alone mixes two streams.
- The stack at a step is the chain of `parent`. The stack at a wait is the runtime's chain of awaiting calls, which is a
  different question (who waits, not who called), and comes from the live executions.
- Library frames are told when the person's code called them, or when the person's code runs beneath them.

**Values:**

```ts
type Shown = null | boolean | string | bigint | number
  | { cut: string; of: number }                              // a long text
  | { a: Shown[]; n: number } | { m: [Shown, Shown][]; n: number } | { t: Shown[] }
  | { s: TypeId; p: Shown[] } | { v: TypeId; i: number; p: Shown[] } | { fn: FunctionId }
  | { ref: 'future'; id: number; on?: WaitOn; call?: number }
  | { ref: 'shared'; id: number; type: TypeId; now: Shown } | { ref: 'object'; id?: number; type?: TypeId };
type WaitOn = { kind: 'timer'; until: bigint } | { kind: 'call'; key: string }
  | { kind: 'context'; name: string } | { kind: 'other'; fn?: number };
```

- The page needs a table of type names, field names and variant names once per build. Run tables have fields and variants
  but drop a type's own name, so the recording build's debug information must add it.
- A future is told apart by what made it: `Run.timer`, a host extern's filling and a call into a context each note its
  id. A future of an async call names its frame (`call`), which the page follows to its wait or its result. So
  `sara` reads as a call to `once`, then `run`, then the context `leave-sara`.
- `bigint` crosses `postMessage` as it is; JSON to the local page needs the repo's `encodeJson` or a tagged form.

**Jobs.** The base must know, for a job, the context and the call of `delegate` it came from. Proposed: the program's
`purpose`, which names `jobServer` already, also names the function that waits on a job (`_decoded`, whose first argument
is the job's number) and the one that runs it (`_runJob`, given the context's name and the job). The recorder links the
two by `(context, number)`. This gives the nearest line, the owning context and the wait's kind together. Not built.

**Cap,** per stream: a ring of events, and one `State` (frames with parent, `pc`, variables) at each end. An evicted
event is folded into the older `State` by the same function the page steps forward with; a frame is dropped once it has
returned and nothing beneath it lives. The newer `State` is "current stack and variables". Steps are numbered by a count,
so they keep their numbers. Built in `$S/cap.ts`.

## 4. Changes the toolchain needs

| Where | What | Lines, roughly |
| --- | --- | --- |
| `compiler/checker/surface/flow/`, `rules/flow/build/` | where statements start, beside a block's operations (`FlowBlock.starts`); a loop's header starts at each pass | 30 |
| `definition/instructions/`, `definition/tables/functions.ts`, `definition/validation/` | `statement`, `variables` | 12 |
| `compiler/lowering/` | emit both when recording; renumber variables past dropped field passes | 50 |
| `compiler/optimizer/index.ts` | leave an entry with `variables` as it is | 1 |
| `compiler/compile.ts` | `BuildRequest.recording`, in the memo's key | 7 |
| `codegen/recording.ts` (new), `entry.ts`, `emit.ts`, `instructions/index.ts` | hooks; one name per register | 140 |
| `runtime/run/recorder.ts` (new) | frames, values, waits | 330 |
| `runtime/run/run.ts`, `externs.ts`, `runtime/host/binding.ts`, `durable-world.ts`, `boundary/host-natives.ts` | the seam `HostBinding.recording(instance)`; notes on timers, host calls, context calls | 25 |

Not in the patch, and needed: leaving implicit calls out (`Operation.role` is set on them, `call-operations.ts` reads it),
the job link, type names in the debug information, and an "out of scope" event for a block's variables (a flow's
`release` names them; today an ended variable keeps its last value in the record).

## 5. Costs measured

`bench.ts`, `cap.ts`, `leave-bench.ts`; Node 26.9, best of 4 or 5 runs (leave request: median of 40).

| Program | Plain | Recording build, nobody listening | Events dropped | Ring of 20k and both states | All kept |
| --- | --- | --- | --- | --- | --- |
| `heavy.ista`, 1.04 M statements | 7.1 ms | 8.2 ms | 16.2 ms | 52.7 ms | 97.9 ms, 147 MB |
| `calls.ista`, 0.4 M statements, 100k calls | 47.8 ms | 53.1 ms | 70.5 ms | 125.1 ms | 122.3 ms, 95 MB |
| `arr.ista`, 60k statements on a 10k array | 11.9 ms | 14.4 ms | 50.1 ms | not run | 61.9 ms, 35 MB |
| Leave request | 16.5 ms | 15.7 ms | not run | not run | 15.2 ms (within noise) |

- **Per statement, all kept:** 141–578 bytes of heap, 49–203 bytes of JSON.
- **The 20k events kept:** 0.6–0.8 MB of JSON; `structuredClone` of them 8–9 ms.
- **Leave request:** 424 events in three streams. Calls and waits are most of it: 47 statements in all.
- **Big values** (`arr.ista`, events dropped): cut at 64 parts 37 ms, at 256 parts 115 ms, whole 2,900 ms.
- **Module size:** leave request 539,579 to 554,757 bytes (gzip 86.3 to 88.4 KB); ORM shop 2.06 to 2.12 MB.

So: record always. The slowest case was 7 times slower with the cap, on a loop doing nothing else, and still ran a
million statements in 53 ms. Uncapped, an endless loop fills memory within seconds.

## 6. Failed attempts

- **Registers sharing a name.** In-process code gives registers that never live at once one JavaScript name. A hook reads
  a variable past its last use, so it read another register's value. A recording build must name each register apart.
- **Field loops.** Lowering drops passes and renumbers registers; the variable list must be renumbered with them.
- **Empty cells and references** (`null` once let go of) must be passed over.
- **Skipping a plain value equal to the last one told** hid `reminders = 1` after a restore. What was last told must be
  forgotten when a run is read back.
- **Considered, not run:** holding a value in the record instead of copying it. A held value is no longer unique, so every
  write would copy the whole array, and a disposable would live longer than the program says.

## 7. Reuse and quality notes

- `Traces.here()` and `Executions.awaitersOf` already give the stack at any point and at a wait. P1b needs only "is this
  frame the person's", which `ProgramDebug.functions` should carry for every debug build, not for recording ones alone.
- `inspectionOf` (`runtime/host/entries/standing.ts`) answers `waitingAt` for contexts from the snapshot, as flat
  locations with no stack or kind; live code has no equivalent. One reader over executions could serve both.
- `HostCall.instance` names the run serving a job, not the context that delegated it. Panels grouping calls by context
  will be wrong until the job link exists.
- `lowering/functions/code/` has no notion of "written by the person" against "built by lowering" past `built?: true`,
  which is dropped before the Definition. The nearest-line rule needs it.
- A function body is not optimized in a recording build, so its program identity differs from the plain build's. A store
  written by one is another program's to the other.
