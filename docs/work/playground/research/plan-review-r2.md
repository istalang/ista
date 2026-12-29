---
description: the second plan review (reviewer milo, run r2) of the playground plan after it was aligned with the final canvas, verbatim — read to see why the phases were recut
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, plan, review]
---

[inform #218744] milo -> komu: REVIEW: plan (playground)
VERDICT: changes required

A second witness, not an instruction: validate each point against the code and decide yourself.
No debt filed: nothing is built, every finding is a plan/design revision. Findings 1-4 are text
edits to plan.md; none blocks starting P0 except 5.

QUALITY — must fix

1. Phases independently falsifiable — P2b's and P2c's done-whens need what their partition does not have.
   - P2b: "a project's `main` is started from the page", "a page reconnects", "a panel is served bundled":
     the page is P2a's, built in another worktree at the same time.
   - P2c: "answers a held call", "picks another example whose panels differ": needs P2a's frame and
     "to answer" panel, and a plug-in with panels (P3, or a fixture nobody owns).
   - Both are end-to-end criteria, while the Process says P2a-P2c skip end-to-end.
   Direction: each done-when in terms of its own surface (P2b: a test client of the page protocol, a
   fixture panel; P2c: the editor, the two workers, `createPlayground` over a stub frame); move the rest
   to the lead's end-to-end list, written down as its own done-when.
   cost if unfixed: QA of P2b/P2c cannot pass or fails for another partition's reason; each builds a throwaway page.

2. Unowned shared surface — the UI workspace itself. P1a owns only its import rule. Its package.json,
   tsconfig, bundler and test setup (happy-dom, Playwright), and its wiring into root `typecheck`, `lint`,
   `cohesion`, `knip`, `verify` and vitest tiers are needed by P2a, P2c (web shell, Monaco) and P2b (serves
   its build) at once. Where the web shell lives (that workspace, or `website/`) is not said either.
   Direction: scaffold it empty in P1a (or P1c) with the verify wiring; contracts.md names the folders
   per phase.
   cost if unfixed: three worktrees each create the workspace; merge conflict on its root files.

3. DRY / layers — the runner's composition is a second `ista run`, and the plan names the wrong reuse.
   - What a run with its hosts is, exists: `cli/commands/run.ts` + `cli/hosts/program-hosts.ts` (manifest's
     hosts, `mountedExterns`, `externsTogether`, two modules for one extern, unimplemented extern named)
     over `importedHostModule`; the loop is `runtime/host/world-driving.ts` ("the one loop every driver
     runs"); reports are `HostReports` (`logs`, `frozen` is already "a context panicked").
   - `loadHostModule` is `cli/hosts/`, on `node:fs`: `src/playground` is below `cli` and the web runner
     has no disk, so P1c cannot use it as written.
   - A new worker per clean start already loads modules anew; `instance` buys nothing there.
   Direction: P1a (structural) moves the hosts composition below `cli` behind the files seam, `ista run`
   on it; P1c's runner is that plus `connect`; pacing is a `Driving` on `world-driving`, P1b's events
   extend `HostReports`. Restore r1's reuse list (`standing.ts` for the function name, traces for the
   person's line): the current plan kept two of five.
   cost if unfixed: two compositions of "a program with its host modules", diverging on every §17.3 rule.

4. Unquestioned serialization / uncertainty front-loaded — P4 waits on P1c, but only its second bullet
   (the record kept by the session, on the protocol) needs P1c. The build option, codegen recording and the
   Definition's debug information need P0 only, are the riskiest and most sensitive work in the task
   (codegen, a persisted format), and the debugger panel is built on stubs of their shape meanwhile.
   Direction: P4a (compiler, definition, codegen; needs p0; debug information as its own structural commit)
   beside P1a/P1b; P4b (session and protocol) after P1c.
   cost if unfixed: the record's real shape arrives after the page built on a guess of it.

5. Fork point — spike 5 holds "pacing by holding answers and timers; an event on each commit", which is
   spike 1's subsystem (held call, held timer) to the same depth. Two parallel spikes will each invent a
   hold. Move pacing and commit events into spike 1; spike 5 is the record and its cost alone.

6. Phase is a deliverable, not a layer (clean-dev C) — nothing runs whole until P0, P1a, P1b, P1c and all
   of P2a-c are merged, and P0's code is thrown away. Spikes 1+2 together are the walking skeleton.
   Question, not a demand: can the first merged phase after P1a/P1b be a thin slice (start `main`, logs,
   calls, one panel, in `ista dev`) that the P2 partitions then widen, so contracts.md is proven by running
   code and end-to-end exists from then on? If rejected, say why in the plan.

7. Derive, never mirror — `session.report({ count, elsewhere, attention })` (design §4.2) is pushed by a
   rendered panel, so a tab that is not mounted shows a stale or no count, or every panel must stay mounted.
   Direction: a pure `report(session)` exported beside the component, which the frame calls. Settle in
   contracts.md.

8. Single source of truth (question) — in the web the worker holds the language server's workspace (open
   texts, a checked program) and the session's builds. Is the build made from the workspace's program, or
   are texts held and checked twice? P1a's "one entry" should say; contracts.md should name the owner.

9. DRY — browser shims. `examples/vite.config.ts` `browserConfig` (buffer, util, NODE_DEBUG) is repeated
   in the website how-to; research (runtime-control §292, eval-delivery §438) flags a playground as the
   third copy. No phase owns removing the need or exporting one fragment. Give it to P1a.

10. DRY — maintained library. P2a weighs a library for the form only. The component set (tabs, splitters,
    dialogs, long lists for timeline and logs) is the same solved problem; examples already use
    react-aria-components. Weigh it once, record the reason.

CORRECTNESS
1. P1a "no second assembler remains" names none. Today: `project/project.ts`, `project/packages/manifests.ts`,
   `documentation/index.ts`, `documentation/checking.ts`, `scripts/profile/inputs.ts`, each on `buildProgram`.
   List which move, so the done-when is checkable.
2. P3 "two thin host files": `examples/orm/library/host/sqlite/` exists. Say it is reused, and that the
   web one passes the same `driver.test-kit.ts`.
3. Process: contracts.md is written after P0, so this review cannot check the contracts. The second plan
   review must be given contracts.md, with an owner per shared file.

ARCHITECTURE DOC
Still accurate. The plan schedules its updates per phase; add to P1a's done-when the hosts composition's
new home (finding 3) and the workspace (finding 2).

ROOT CAUSES
- Phases are cut by layer (core, kit, two shells, plug-in), and their acceptance is written as the user
  story. The story crosses layers, so done-whens reach into sibling partitions (1), shared scaffolding has
  no owner (2), and nothing runs whole until late (6).
- "Built on what exists" lists units, not compositions. The runner is `ista run` with a face; the plan
  sees `Clock` and `loadHostModule` but not the composition and the layer they sit in (3, 9).
- Dependencies are drawn per phase title, not per code surface: P4 inherits P1c's delay for one of its
  two halves (4), spike 5 carries spike 1's subject (5).


