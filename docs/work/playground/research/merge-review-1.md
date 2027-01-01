---
description: the merge review of the playground branch at 7935bb937d, verbatim (reviewer noga, r152) — read before triaging or rechecking its findings
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, review]
---


REVIEW: merge
VERDICT: changes required

A second witness, not an instruction: validate each point yourself and decide. Evidence: [ran] reproduced by script, [read] traced in code. Not done: full verify, any browser run; most test bodies not read. Cohesion and citations pass.

QUALITY - must fix
1. Single source of truth - design.md, the spec of this merge, describes another product. §2.1 and the `session.build` row offer a newer build ("switch or stay"); §3 has local sources read-only "with no editor". The code and docs/arch/playground.md have neither. Also false: dev.ts banner (rebuilds on change, read-only sources).
   cost: the next plug-in is planned on a removed model. Fix: cut design.md to what docs/arch doesn't say, or correct it.
2. Dead code from removed designs [read]:
   - `SourceView` (kit/source/source-view.tsx, 198 lines): only a test double draws it. The session still computes `spans` per source for it (build/source-shown.ts).
   - `sharedExports` / react-exports.json: only tests read it.
   - `LocalShell.dispose`: no caller.
   - Kit: `ScopedList`, `Inset`, `Heading` and several unused props.
   - `Calls.of`, `StepWindow.newest`, `StartRefusal.until`.
   cost: public kit surface, and frame tests asserting on a renderer no user sees. Fix: delete.
3. DRY - who ran (`RanBy`) is rebuilt in about 6 places beside the private `ranOfKept` (session/run/streams-kept.ts): run-there, timers-due, projection, event-log, view/ran, line-marks. Move it to protocol/ and use it.
4. DRY - "is this call the person's" is in history/person-awaited.ts and negated in run-kept.ts `answering`; the asking hosts are derived again in view/pace/controls/stepping.ts. Pacing and Next context can drift apart. One predicate.
5. DRY - the reconnect loop is written in http-transport.ts and language-link.ts and already differs, which is half of bug 1 below. One loop in line-stream.ts.
6. Two owners of one path - `Session.made` is public for tests only; both shells use `building`. Make it private.

CORRECTNESS - must fix
1. page/local/language-link.ts [ran]. `isPosting` is shared by connections: a post that fails after a new one opened leaves its `initialize` unsent, so the server looks away until the tab is hidden and shown. A refused post (413, over 8 MiB) reconnects forever with no pause. Fix: posting state per connection, and a cut connection counts as lost.
2. Package build inherits NODE_ENV [ran]. verify's slow tier rebuilds under vitest (NODE_ENV=test), leaving a dist whose kit.js uses `jsxDEV` (undefined in production React) and holds /Users/... paths. Publishing that dist ships both. Fix: pin production in the playground build; assert it in the exports test.
3. runner/watched-externs.ts [ran]: a promise resolving to a non-JSON value throws inside the success handler, so the run ends as a toolchain failure. The synchronous path makes it that call's crash. One encode-or-crash function.
4. runner/thread-runner.ts [ran]: no `exit` listener, so a host module calling process.exit leaves the run busy forever.
5. session/run/calls.ts `runEnded` [ran]: only `open` becomes `unanswered`; the protocol says open or held. After pause, answer, stop, the call stays held and `next` still offers it.
6. session.ts `#start` [ran]: `pacing.begins` runs before the refusal, so a refused start moves an ended run's clock.
7. dev-playground.ts [ran]: a throw between the watchers and the server (an unwritable ~/.ista/dev) skips `stop()`, and `ista dev` never exits.
8. runtime log-lines.ts [ran]: `job` leaks into the log JSON of `ista run`, `ista test` and standalone builds, playground or not. Pick the fields.
9. runtime commits.ts `commitTerminated` [ran]: never tells the observer, so the playground's `terminated` handling is unreachable and an isolated child reads as panicked.
10. frame/places/panel/panel-read.tsx [read]: a plug-in's `report` or `titleOf` runs outside the error boundary, so one throw blanks the page. playground-plugins.md promises the opposite.
11. frame/message/strip.ts [read]: an unanswered synchronous extern disables Run, and its worded reason is dropped.
12. frame/code/line-marks.ts `lookedMarks` [steps ran, overwrite read]: values are keyed by line, so `const twice = list.map { it * 2 }` loses `twice`. Key by stand.
13. playground/local/disk-edits.ts [logic ran, timing inferred]: a file list asked before a save and heard after it puts the old text back.
14. ORM WebAssembly driver [ran]: 3.0 binds as an integer (`? / 2` gives 1, Node gives 1.5). Binding errors (empty SQL) become Unavailable, which a transaction retries without end. Add both cases to the shared driver kit.
15. Snapshot shape changed (`awaitsJob`) with the version still 14, against the file's own rule; the interface format gained required fields at version 1. Bump both. No migration needed.

INTEGRATION
1. The steps-within-a-line phase made a stand the unit; `lookedMarks` still uses the line (12).
2. Runtime to session: the observer contract includes `terminated`, which the runtime never sends (9).
3. The plug-in contract's own example omits `place`, which the runner requires: playground-plugins.md and spec §17.3. Copied as written, every start is refused.
4. "Timer held while paused" is decided in timeline-model.ts and debugger/contexts.tsx; the reuse index names `holdsDue`, which is gone. Make `held` a `TimerStands`.

QUALITY - filed as debt
15 items -> docs/work/playground/debts.md, "Filed by the merge review" (uncommitted in the worktree; commit it with your fixes).

ARCHITECTURE DOC
The architecture is as described. Needs updates:
- architecture.md: LSP sync is Incremental, not Full.
- definition.md frontmatter: v34 should be 35. runtime.md: `Recordings` is in host/entries/recordings.ts.
- reuse/playground.md: `mainTabs`, `standingOf` (panels-placed) and `holdsDue` no longer exist; the `ScopedList` rule contradicts Calls.
- playground/README.md: says the browser keeps breakpoints (not under `ista dev`) and omits editor/.
- bottom-place.tsx banner contradicts its own wrap.

ROOT CAUSES
1. Designs were replaced and the losing side was not removed: the Start panel, the read-only source, offered builds, react-exports. Most of Quality 1-2 and bug 11 come from this. A phase that replaces something should end by deleting it.
2. Failure paths got a second, weaker route: promise vs synchronous externs, held vs open calls, `exit` vs `error`, `report` vs drawing, terminated vs committed. Merge each pair into one path rather than adding a guard.
3. State outlives what it belongs to: posting state across connections, a file list across a save. Scope it to its owner and the case disappears.
4. Contracts live in prose twice (design, arch, plug-in doc, spec) and nothing checks examples or names against the types.
Clean: run state is not mirrored in the page, one record ring, one stepping rule, one build maker for both shells, and recording costs nothing when off.

