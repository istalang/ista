---
description: the first merge review of the playground branch, verbatim, with who fixes what — read before working on a finding of it
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, review]
---

# Merge review 1 (nune, r40): changes required

## Who fixes what

| Finding | Phase reopened |
|---|---|
| Must-fix 3, 5, 6, 7; of 10: the log level, `HostAddress`, `paceLive`/`deployedStart` | P4b |
| Must-fix 1; Integration 1, 2, 3; of 10: `hostsOf` bypassed | P2c |
| Must-fix 2, 8, 9; of 10: the page state's store; Correctness 1, 2 | P2a |
| Must-fix 4 and the architecture docs | the lead, after the three merge |

A finding the code contradicts is said in the phase's report, not fixed.

## The review, verbatim

REVIEW: merge (playground, main...playground, 684 files)
VERDICT: changes required

A second witness, read by slices (session, runner, toolchain, kit, frame/panels, shells, ORM/docs), nothing run. Validate each finding yourself and decide; none is an instruction.
The seams the contract spelled exactly held: both shells use `Transport`/`viewOf`, `runnerAt`, `builtFromWorkspace`, `local-addresses.ts`, `page-outputs.ts`; the paced run, the files seam, the LSP off Node, hosts composition and the authored mark each have one home.

QUALITY — must fix
1. DRY / contain complexity — "a workspace's program as a session's build" is written per shell: `src/cli/commands/dev/project-builds.ts` (every module, sha digests, alike-skip, the `source` command) and `playground/web/session/session-host.ts` + `page-program.ts` (`main.ista` alone, document version as digest, skip by identity). Same `ServedProject` → `BuildMade`; only the host list differs. One unit in `src/playground/build/` giving files, build, alike-skip and `source`.
   cost if unfixed: every change to what a build tells a page is made twice; the web copy is already behind (Integration 1).
2. No double standards — the built-in panels are not on the plug-in contract (design §2.6): they take `BaseSession` (`playground/view/base-session.ts`), and its members are `PanelSession`'s spelled again: `openedItem` vs `item`, `describedOf` vs `manifest` (raw `viewed.build?.taken?.interface` in 4 more files), raw `send({kind:'start', arguments: encodeJson(…)})` in `start.tsx`/`header.tsx` vs `session.start`, and the `linkedOf` adapter. Make `BaseSession` a `PanelSession` plus the whole-view extras, built by `panelSessionOf`; the three adapters go.
   cost if unfixed: the contract is exercised by the fixture and the ORM alone, and each new member is spelled twice.
3. No punning / one shape per concept — "a live run or an instance" has four shapes in the runtime: `Maker {instance}|{live}`, `WaitingTimer.live: boolean`, `RecordStream.durable: boolean`, and `HostCall.effect === undefined` (an idempotency key's absence read as "live", `src/playground/runner/told.ts` `runOf`). The runner holds one converter per shape. One tagged ref on all four, one converter.
   cost if unfixed: a change to when `effect` is set mis-attributes every call, log and `fills` silently; each new report picks a fifth shape.
4. Docs anchored to a task folder — ~135 files (banners in `src/playground`, `playground/`, the ORM, `biome.jsonc`, `tsm.json`, `dependency-layers.mjs`, `docs/reuse/playground.md`, `docs/arch/playground.md:15`) cite `docs/work/playground/{design,contracts,plan}.md`, and the plug-in contract (design §4, contracts §2, §3, §6), a public API, has no long-lived home. Promote it into `docs/arch/playground.md` (or the spec) and re-point once.
   cost if unfixed: every citation dies when the task folder is archived; `citations` does not cover banners.
5. One edge converts (arch invariant) — `recorded`/`recordStands` carry the runtime's raw events, bigint times included, so the session converts too: `Number(cause.until)` at `session/run/starts-and-contexts.ts:160` beside `runner/told.ts:49`. Convert `of.until` in the runner as it tells (then `awaited` takes one shape), or state the exception in the doc; the first is less code.
6. Contain complexity — a command whose handler throws ends three ways: in-process rejects, HTTP answers 500 reworded, the worker hand-writes `{kind:'refused', why: String(error)}` (`playground/web/session/session-dispatch.ts:20`). Catch once in `Session.send` (`session.ts:141`); the dispatch's arm goes.
7. Typed handler table (AGENTS) — how an event kind is kept is spread over `standingOf` (optional, cast), `outlivingRun` and `heldWhole` (`session/event-log.ts:33-54`): a new kind left out compiles and becomes a capped moment. One `satisfies Record<EventBody['kind'], …>`.
8. DRY, kit — reading a `Shape` is spelled per consumer: a variant's fields (`kit/form/draft.ts:92,165,272`, `value-fields.tsx:266`, `words/values.ts:69`), an item's schema (3×), a field's first draft (3×, `leftToDefault` re-spelled as a literal). `variantFields`/`itemSchema` beside `shapeOf`, one `fieldDraft`.
9. DRY, panels — how a call or timer stands is worded per panel ('Answered, held' 2×, 'Never answered' 2×, 'Due, held' 2×, 'Paused'/'Replay' 2×, `whoOf` vs `answeredIn`); and counting in words has five homes in two styles (`kit/words/times.ts`, `view/build.ts`, `panels/calls/calls.tsx`, `panels/debugger/status.ts`, the ORM's). One `callStanding` in `view/calls.ts`, the timer's in `view/timers.ts`, one `counted` exported by the kit.
10. DRY, small, each a few lines: the page state's store beside `stored` (`kit/page-state.ts:30`, its debt ticked paid); the log-level union twice beside `LogLevel` (`protocol/runner-told.ts:96`, `page-events.ts:199`); `HostAddress` field by field beside `rootHost` (`src/live/standalone.ts:70`, `testing/fixture.test-kit.ts:34`, `cli/hosts/program-hosts.ts:57`); `paceLive` and `deployedStart` building the same worlds (`src/runtime/program.ts:586-628`); `hostsOf` bypassed (`website/src/playground/examples.test.ts:42`).

QUALITY — filed as debt (18 lines appended to docs/work/playground/debts.md)
stream-steps in `protocol/`; `Awaited` as optionals; failure pair 4× and `AppRequest`; `madeByJob` by search; the page's unbounded fold; `recordingBase.hold`; no light entry for a host half or panel (Result JSON, liveness, `thrownMessage`, unwrapping `done`); `programInterface` in the playground folder; `$ref` 3×; recording inferred from `variables`; `testModulesOf`; two value writers; test kits written thrice; the ORM's names and panel path; `httpTransport.send` before a hello; `Recording.readBack`; questions on `unsettled`, a save's line and number; stale twins in debts.md.

CORRECTNESS
1. `playground/panels/debugger/contexts.tsx:34` `timerRow` matches a wait's timer by instant alone, where `view/timers.ts:20` matches `of` too: another context's due timer at that instant marks this wait "Due, held". Read `timersOf`.
2. `kit/form/draft.ts` float: `Number(typed)` takes `0x10`, `0b1` as a Float.

INTEGRATION
1. Going to a source line does nothing in the web (design §4.2 `openSource`, §10): `EditedSource` is `{editor, examples}` with no way to hand a line over, the frame only does `setSide('code')` (`frame/frame.tsx:102`), `web-shell.ts` never reads `Viewed.source`, and the web's `files` hold `main.ista` alone, so a site in another module of the example (the shop has them) has no file. Must fix, or a ruling that the web has no source links. Must-fix 1 gives the files; the shell then reveals.
2. Question: `ista dev` takes hosts from the manifest, the web from `Example.hosts`/`linked`, ignoring the example's own `package.ista`. Likely meant (sqlite-wasm); say so in `examples.ts` and the contract.
3. `LoadPanel(key, attempt)`: the web ignores `attempt`; check "load it again" promises nothing there.

ARCHITECTURE DOC — needs these updates
- `docs/arch/playground.md`: "the runner is the one edge that converts" (must-fix 5); "nothing is found by searching" (`madeByJob`); line 15 points at the task folder (must-fix 4).
- `docs/arch/architecture.md`: exports omit `/language-client` and `/playground/kit`.
- `docs/reuse/playground.md`: `createPlayground`, `stepsFixture`/`variablesFixture`, `streamOf` each listed twice.
- `docs/spec/17-…/03-host-interface.md`: the commands taking `--constant-fuel` omit `dev`.
- `playground/README.md:40`: "never `src/`" is untrue of three test files.
- `design.md` §2.6 is untrue until must-fix 2.

ROOT CAUSES
- The contract was exact at the transports and prose above them. Where it named types (`Transport`, `RanBy`, addresses, outputs) the partitions agree; where it said "one unit taking a workspace", "written on the plug-in contract", or nothing (the runtime's name for a run), each partition wrote its own: two builds, two sessions for a panel, four run identities.
- The record (P4b) joined a protocol designed as "converted at the runner, types only" by letting the runtime's events and the ring's internals cross as they are.
- The plug-in contract was treated as the task's output, not a product surface: no durable doc, and no light entry a host half or panel takes values from, so its first outside user (the ORM) re-derives liveness, the Result's JSON, counting and hear-then-publish. Several open debts are this one.
- Panels were written one at a time: `view/` is the right home for "read once, said in each place" and holds the run and the build, not calls or timers.
- Phases appended to shared docs with no merge pass (twin reuse entries, twin debts, a debt ticked unpaid).
