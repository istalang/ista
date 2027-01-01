---
status: done
---
PHASE p2a — done

SHIPPED:
- The page of `ista dev` and of a page holding an editor, in `playground/`: `Frame({ view, loadPanel, source })` in both modes and at its widths (header, the one strip, tabs and open panels, the timeline with replay), over `usePlayground(view)`; the read-only source viewer; the kit (`@istalang/ista/playground/kit`: blocks, the one `Form` over every kind of value, words, `usePageState`, `PageStateScope`); the built-in panels (debugger with tree, variables, call stack, saves and source; to answer, with the three ways; start; clock; calls; logs; source).
- Libraries, recorded in `playground/README.md`: `react-aria-components` for the components; the form over the interface's schemas is the kit's own (the dialect has one reader, `shapeOf`, in the package; whole numbers travel as text to a `BigInt`).
- Built into the package under `dist/playground-page/` (page, stylesheet, import map, `react-exports.json`, `classes.txt`, `styles.css`, the kit and its declarations).
- After the merge of P2b, P2c and P4b into the phase: the stubs dropped (`recordedWords` writes every kind of `RecordedValue`, a context is named by its function and first input, a standing stack is read by its wait's `frame`); the web shell takes the frame's own types (`frame-seam.ts` deleted); the site's page takes `Frame` (`bare-frame.tsx` deleted); the editor's colours are the design's tokens, read where it stands, following the frame's theme (one table of code colours with the source view).
- The lost session (QA): `Transport.events(after, heard, lost?)`, `Transport.retry`, `Viewed.lost`, `view.retry()`; the HTTP transport backs off from 300 ms to 5 s; the frame says it, takes nothing but Try now, and says once it is connected again.
- Tests: component tests of the frame and each panel in each state of `panels/testing/leave.test-kit.ts`, a tab's count with its panel unmounted, the draft's round trip over a hand-written dialect and over an interface the compiler wrote (QA's); browser tests (`page.nightly.test.ts`, `web/framed.nightly.test.ts`: the web shell in the real frame, the editor's theme, the `small` width).

DEVIATED:
- Contract, recorded in `contracts.md` §3 and §6: `usePlayground(view)` only reads a view, which a page's entry makes (`viewOf`) and closes; `View.openSource`/`Viewed.source` take `SourceLine` (`module`, `line`, `column`); `source` is `{ editor: ReactNode, examples?: ReactNode }` or `{ read }`; `LocalPage({ view, loadPanel })`; the transport's `lost`/`retry` above.
- Moved into the package: the schema dialect's reader (`src/definition/formats/interface-shape.ts`, exported by `@istalang/ista/playground` as `shapeOf`, `Typed`, `Shape`, `FieldShape`, `within`, `untyped`), `variantTagKey` to `src/foundation/language/well-known/variants.ts`; `Site`, `SourceLine` exported.
- `scripts/package-exports.ts` gained `workspaceBuilt`/`ownExportSources` (the kit's export is built by the workspace, not tsdown).

PLAN IMPACT:
- A plug-in's panel (P3) imports the kit by `@istalang/ista/playground/kit`; tones are named by meaning (`wait`, `you`, `fail`, …); a plug-in's page state is its own part (`PageStateScope`).
- The workspace exports `./frame` (`Frame`); `./web/frame` is gone. `createPlayground({ frame })` takes `(props: WebFrameProps) => ReactNode`.
- Any new `Transport` gives `retry` (a no-op where its session cannot be lost).
- P2b's `tailwindAlone` fallback (debts.md) is payable now: the built page ships `styles.css`.
- The site's page now shows the real frame; it is still linked from no navigation, and was neither built nor opened locally (typecheck only; CI builds the site).
- QA's ambiguity for the lead: plan.md says "through the testing `session`"; the component tests use `scripted` (a scripted transport under the real projection), since `/playground/testing`'s `recordingSession` is a `PanelSession` and cannot carry a built-in panel's session. The plan's wording should move.

DEFERRED: none

DEBT FILED (debts.md):
- The local page's bundle carries the whole of `@istalang/ista/playground` (1.2 MB), for the lead to place.
- By the reviewer: the page reads `main` and a start's number out of the session's spelling of a start's name; `Table`, `KeyValues` and `Badge`'s `rule` tone have no user until P3.
- The reviewer's last nits, not fixed (a fix would stale both approvals): `Transport.retry` required though two transports stub it; the out-of-reach props written three times in `frame.tsx`; `second = 1000` in two files; a top-level `defaulted` draft read with no problem noted.

QA (lufa, r33), first verdict:

    P2a QA verdict: fail (changes). Tests added in db990f6248; 7 of them fail on purpose, reproducing violations 1 and 2.

    VERDICT: fail

    VIOLATIONS
    1. plan P2a done-when, "a form round-trips every kind of value the interface can describe" — a field with a default cannot be given an empty text, an empty array, an empty map or none: the draft leaves the key out, so the program reads its default.
       repro:    npx vitest run --project quick playground/kit/form/real-interface.test.ts
       observed: echoNoted({by:"ada", tags:[]}) through draftOf + filled reads tags ["new"]; note "" reads "none"; seen null reads 3 (4 tests fail)
       expected: the program reads what the value held
    2. same criterion — a value of a type with no spelling (Json, a type parameter, a host type) is corrupted where a text is digits followed by n: typedJson's regex rewrites it.
       repro:    npx vitest run --project quick playground/kit/form/draft.test.ts
       observed: "5n" comes out 5; ["12n",12] comes out [12,12]; {"7n":1} becomes text that is no JSON (3 tests fail)
       expected: the same value
    3. plan P2a done-when, "each state the canvas draws" (StateLost; review-4 F11; design.md §3) — the frame has no lost-connection state: no "Lost the connection… Trying again", no "Try now", nothing dimmed, no "Connected again" on a resume. Not among design.md §10's exceptions, no debt filed.
       repro:    grep -rniE "lost the connection|try now" playground src/playground   (no hit); src/playground/page/http-transport.ts:118 "what it was lost to is nothing a page shows"
       observed: a page whose stream is lost looks live and its commands fail one by one
       expected: the state drawn, and a component test of it
    4. canvas StateLoop / design.md §2.2 "reported with the time since" — the busy state says "Still running" with no duration, though run.busySince is told. Minor.
       repro:    playground/panels/debugger/status.ts:150-156
       observed: no time since
       expected: "Running for N seconds"

    AMBIGUITY (not resolved)
    - "through the testing `session`": the component tests use `scripted` (a scripted transport under the real projection, playground/kit/scripted.test-kit.ts), not /playground/testing's recordingSession, which is a PanelSession and cannot carry a built-in panel's BaseSession. The plan's wording or the tests must move.
    - A Unit result prints as "none" (kit/words/values.ts writes every null so; the schema is {type:"null"} for Unit and None alike) while a recorded Unit prints "()". design.md §10 wants values as Ista writes them.

    E2E TESTS ADDED (all component or behaviour tests, quick tier)
    - playground/kit/form/real-interface.test.ts: the draft over an interface the compiler wrote, compared by what the program's decoder reads (every field kind, a recursive type, optional variants, defaults, Json).
    - playground/kit/form/draft.test.ts: Json texts of digits and n.
    - playground/panels/debugger/debugger.test.tsx: busy run, a timer due and held, a context panicking on its own while the run goes on, a library frame on the call stack.
    - playground/frame/frame.test.tsx: busy run (Stop still works), due-held timer's mark, failed context in the header, Run main off while main runs with Start's "begins clean", Hide returned.
    - playground/frame/timeline/timeline.test.tsx: a record that dropped steps (numbers kept, "no longer kept", Back stops).
    - calls (what the selection leaves out, Show everything), to-answer (no "Fail as expected" without a Result), clock (Due, held), source (lines stale on an offered build too).
    - Kits: playground/panels/testing/leave-interface.test-kit.ts split from leave.test-kit.ts (400-line limit); src/cli/echoing.test-kit.ts extracted from program-interface-schemas.test.ts, indexed in docs/reuse/testing.md.

    UNCOVERED
    - Widths: only the nightly browser tests see them (page.nightly, web/framed.nightly); not run here. No test asserts the second local panel hides at mid width.
    - reports/p2a.md does not exist, where every other merged phase has one.
    - Not run: full suite, slow tier, nightly, build.

    ROOT CAUSES
    - The form was tested against a dialect its author wrote by hand (kit/schema/typed.test-kit.ts): every field required, no `{}` schema, whole floats filtered out. The two gaps in the generator are exactly the two defects. A draft has one state, "untouched", for both "left to its default" and "empty", so the two cannot be told apart.
    - BigInts are carried through JSON text by a marker inside strings (`"123n"` then a regex), punning a text with a number.
    - Transport has no way to say the connection stands or is lost (contracts.md §3), so the frame cannot draw it; P2b decided in the transport that a page shows nothing of it, against the canvas.


QA, recheck:

    P2a recheck: pass, verdict approve recorded. All four violations are fixed in 3517a38d3a, 8994a4d6d9, 68c08b5685: my 7 reproductions now pass (defaulted fields left or given, Json text keeps digits+n), the lost session is drawn and tested (frame.test.tsx, http-transport.test.ts, view.test.ts), a busy run says "Running for N seconds", Unit prints (). Ran: quick tests of playground, src/playground, src/cli/commands/dev and program-interface-schemas (363 pass), biome, both typechecks. Still open for you, not blocking: the plan says "through the testing session" while the component tests use scripted; reports/p2a.md does not exist; widths are covered only by nightly tests, not run here.

REVIEW (moto, r32), first verdict:

    REVIEW: phase P2a (playground--p2a, 983f2b0f80 + 6ee36267ce + the workspace's part of the merge)
    VERDICT: changes required

    A second witness, not an instruction: check each finding against the code and decide yourself.
    Scope read: playground/ (kit, frame, panels, local, build), src/playground/page/result-sides.ts,
    the protocol and config lines the phase added. P2b's and P4a's commits in the range are not reviewed.

    QUALITY — must fix

    1. clean-dev:cohesion-by-feature — the frame and the panels import each other's insides, and
       `panels/shared/` is the grab-bag both lean on.
       - frame → a panel's folder: `frame/timeline/*` → `panels/debugger/replay.ts`,
         `panels/clock/timers-due.ts`, `panels/answer/open-calls.ts`; `frame/header.tsx` →
         `panels/start/start-words.ts`; `frame/frame.tsx`, `dock.tsx` → `panels/shared/*`.
       - panel → panel: debugger → `source/line-marks.ts`, `source/use-source.ts`,
         `clock/timers-due.ts`; source → `debugger/replay.ts`, `debugger/record-asked.ts` (a folder cycle).
       - `BaseSession` is made by the frame and defined under `panels/shared/`; tsm.json had to except it.
       These are readings of the view that frame and panels share (who ran, how the run stands, scope,
       replay, timers, open calls, refusals). Give them one home named for that, which both import, so a
       panel's folder is a leaf again and "add a panel = a folder" (README) is true.
       cost if unfixed: P2c, P4b and P3 land on it; every reading added later picks a folder by accident.

    2. clean-dev:dry — one fact of the view is read and worded in several places:
       - how the build stands: `buildWords` (frame/strip.ts) and `noBuild` (debugger/status.ts), the same
         decision tree twice; the count of errors four times (strip.ts ×2, status.ts, debugger.tsx).
       - how a run ended: `ends` (shared/run-words.ts), `endings` pills (status.ts, same words),
         `overWords` (timeline/pace-words.ts).
       - what refuses a start: start-words.ts, status.ts `refused`, strip.ts `refusedStrip`, pace-words.ts.
       - a state's word: `stateWords` (ran-tree.ts) and `selectedWords` (status.ts); `glyphs` (ran-tree.ts)
         is an identity map; "ended and never returned" is decided twice (`standingWords`, `glyphOf`).
       - `starts.size + contexts.size > 0` six times; `'start' in ran ? starts.get : contexts.get` three
         times (names.ts, timers-due.ts, debugger.tsx).
       - a ran's key spelled by hand three times (`${isStart ? 'start' : 'context'}:${name}` in header,
         contexts, tracks) and `JSON.stringify(ran)` twice (status.ts, clock.tsx), where `streamOf` and
         `sameRan` exist and scope.ts already uses them.
       - same day: contexts.tsx compares `dayOf`; timeline-model.ts `labelsOf` splits its own formatted text.
       - `'The next start begins clean.'` ×3, `type Site = NonNullable<…>` ×3 (the protocol has `Site`),
         `minute` ×2, the clipboard write ×2, `NOT_SAVED`/`EVERYTHING`/`Nobody yet` ×2–3.
       cost if unfixed: the canvas's next wording change is a hunt; two already differ only by capital.

    3. clean-dev:dry / no-double-standards — the kit's `Form` has no user, and the two forms the phase
       needed re-implement it. `AnswerForm` and `StartForm` each carry the same `{drafts, tried, refused}`
       state, the same send → refused → catch, the same problems gate and alert. `Form` keeps its draft in
       component state, which the kit's own one-way rule forbids ("never component state for it",
       docs/reuse/playground.md): that is why its first users could not use it. One form over
       `usePageState` taking an async submit that may refuse, used by both.
       The same for a text field: its classes are written out in value-fields.tsx, clock.tsx and logs.tsx
       (input, field grid, the small type beside a label), though the reuse doc says no block is styled
       twice; and the panel scaffold (`PanelHead` + scroll box + `Blocks`) is repeated in six panels.
       cost if unfixed: a plug-in gets a form the page itself does not trust; three copies drift.

    4. clean-dev:dry — the interface's schema dialect is read in two places and its tag has three homes.
       `sideOf` (src/playground/page/result-sides.ts, new here) reads an enum's `oneOf`/`_type`/`properties`
       by casts; `variantOf` (playground/kit/schema/shape.ts, "the one reader") reads the same. `'_type'`:
       `variantTagKey` (checker/surface/declared/json-form.ts), result-sides.ts, shape.ts.
       Root: shape.ts needs no React and no browser, yet sits in the workspace, which the package cannot
       import. Moved beside the interface (the package), `resultSidesOf` is a few lines over `shapeOf`.
       cost if unfixed: a change of the dialect is three edits across a package boundary.

    5. clean-dev:no-double-standards + stable-dependencies — the kit is a published entry
       (`@istalang/ista/playground/kit`) and names one concept five ways: an error is `fail` (Badge),
       `red` (Pill), `err` (Row, the strip), `bad` (Button); the person's is `you`/`amber`/`held`.
       Two vocabularies are mixed, by meaning and by colour. Pick one before P3 codes against it.
       cost if unfixed: a rename of a public surface after its first outside user.

    6. clean-dev:local-reasoning — `usePageState` is one flat, untyped map shared by the frame and every
       plug-in's panel (the kit exports it): a plug-in using the key `note`, `replay`, `theme` or
       `open-panels` writes the frame's own state, and two plug-ins collide with each other. Scope a
       panel's keys by its panel key where the frame mounts it, so no caller has to know the others'.

    7. AGENTS.md "No barrels" — `panels/calls/outcome-words.ts` imports `written` through `kit/kit.ts`,
       which its banner says nothing in the workspace does.

    8. clean-dev:step-back (illegal states) — `PanelShown` carries `builtIn?`, `standIn?`, `from?`, so
       dock.tsx guards states that cannot be (`standIn === undefined → null`) and branches own/plugged in
       `reportOf`, the body and the retry (page state for one, `modules.reload` for the other), though
       panel.ts says one shape serves both. A union of the two, or one `{ module, session }` resolved
       where the panels are listed, deletes the branches.

    QUALITY — filed as debt (docs/work/playground/debts.md, commit 5521d413e9)
    1. The page reads `main` and a start's number out of the session's name spelling.
    2. `Table`, `KeyValues`, `Item.on`, Badge `rule` have no user until P3.

    CORRECTNESS
    1. kit/use-playground.ts — `viewOf` (which opens the event stream) runs in a `useState` initializer
       and `view.close` in an effect's cleanup. main.tsx renders under `StrictMode`: in a development
       build React runs the initializer twice (one stream never closed) and the effect's cleanup once,
       closing the only view kept. `npm run dev` in playground/ should show a page that hears nothing;
       the nightly test runs the production build, which does neither. Simplest: the entry makes the
       view and the page takes it.
    2. `session.open(panel, item)` is sent with an item (calls.tsx, contexts.tsx) and nothing reads
       `viewed.opened.item`; `Item`'s `on` is never set. Opening "at a call" opens the panel only.
    3. answer-form.tsx, start.tsx, clock.tsx — a command's answer is written as `{ ...typing, … }` from
       the render that sent it: what was typed while it was awaited is overwritten.
    4. kit/source/source-view.tsx — `memo(DrawnLine)` never holds: `linesOf` builds new `pieces` at every
       render. Memoize `linesOf` on text and spans, or drop the memo.
    5. Question, may be load-bearing: debugger.tsx `Errors` opens a line with a made-up
       `Site { function: '' }`.
    6. Nits: tracks.tsx repeats 268/230/184px and 84px beside `columnWidth`; vite.config.ts spells
       `page.css` where `pageFiles.stylesheet` is its home; logs.tsx a raw `<button>` among RAC buttons.

    ARCHITECTURE DOC
    docs/arch/playground.md and playground/README.md are accurate as written. README "What it holds"
    changes with finding 1 (where the shared readings live). Still open from P2b, now payable: the
    `tailwindAlone` fallback (debts.md), since this build writes `styles.css`.

    ROOT CAUSES
    - A panel was the unit of work, so each reading was written where its first panel needed it; the
      frame came after and reached in. Nothing owns "what the view says", so words and decisions repeat.
    - The kit was drawn from the canvas's list of blocks, not extracted from the six panels: what they
      share (form state, text field, panel scaffold) is not in it, and what is in it beyond them
      (`Form`, `Table`, `KeyValues`) has no user. The plan kept P2a one phase to avoid exactly this.
    - The workspace/package line was read as "page code here", not "what needs React or a browser here":
      pure readers of the package's own formats landed on the far side and were written again in the package.


REVIEW, rechecks:

    RE-REVIEW p2a: changes required, two lines only. Check it yourself; a second witness, not an instruction.
    Fixed and verified in the tree: 1 (playground/view/ is the one home; no frame->panel and no panel->panel import left), 2 (build, run end, refusal, state words, hasRun, keys each read once), 3 (one Form over page state, used by Start and Answer; Field and Panel blocks), 4 (interface-shape.ts in the package, variantTagKey one home), 5 (tones by meaning: fail/you/wait), 6 (PageStateScope), 8 (PanelShown a union). Correctness 1-5 fixed (view made by the entry, openedItem read, functional setTyping, linesOf memoized, no made-up Site); nits done.
    Still open, finding 7 (AGENTS.md no barrels; kit.ts banner says nothing in the workspace imports through it): playground/view/start-refusal.ts:7 imports functionName and playground/panels/shared/call-values.ts:9 imports writtenValue through ../kit/kit.ts. Import from kit/words/function-name.ts and kit/words/values.ts. Nothing else. After that: approve.

    RE-REVIEW p2a: approve. 5e9ce4007f closes finding 7: no import through kit/kit.ts is left in the workspace. Open debts stay in debts.md (start names read by the page; kit blocks with no user until P3).

    RE-REVIEW p2a (db990f6248..68c08b5685): approve. Read the source diffs, ran nothing; a second witness, decide yourself.
    Good: `defaulted` is a variant of its own and `isUntouched` is gone (emptiness no longer puns for "left out"); `Settable` serves optional and defaulted; `typedJson` replaced by the package`s `encodeJson`; lost is one fact in the view, said once in the strip.
    Nits, none blocking:
    1. clean-dev:isp — `Transport.retry` is required and two of three transports stub it `() => undefined`, while `lost` beside it is optional. Make `retry` optional too (`transport.retry?.()`) and both stubs go.
    2. clean-dev:dry — frame.tsx writes `{...outOfReach(lost)} className={lost ? OUT_OF_REACH : ""}` three times (header, body, timeline); one helper giving both props.
    3. `second = 1000` is now in kit/words/times.ts and panels/debugger/use-now.ts.
    4. draft.ts `read` of a `defaulted` left to its default returns `missing` with no problem noted: safe only while a struct reads it first, as the comment says; a top-level one would be submitted as undefined.

RISK:
- The editor's theme is read by painting a CSS colour to an `OffscreenCanvas`; a browser without one keeps Monaco's own colours.
- The lost strip appears at the first lost stream (300 ms before the first retry): a brief hiccup shows it briefly.
- The site's page with the real frame is untested outside the workspace's own test page.
- Not re-run after the last commits: the full quick suite of the whole package, the slow tier (both green one commit earlier, before a file move).

---

PHASE p2a, reopened — done

SHIPPED (49f75f88b7, e25f7d7e41):
- Entering a replay pauses a program that plays (once, and only a live run that is not paused); Play leaves it; any selection through the frame's session leaves it (`useReplayControl`, `useSelectionLeavingReplay` in `playground/view/replay.ts`). The banner and the component tests say so; QA's red end-to-end test passes in both shells.
- The local header names the project by its package (`programName`, `src/playground/build/program-name.ts`, exported by `@istalang/ista/playground`), never by the build's hash.
- The timeline says a stand-in leaves the next to the person where one `needsPerson` with no call open.
- The debugger shows what a start or a context returned ("What it returned"), above its last values; a start's by the type it returns (`playground/panels/debugger/returned-words.ts`). `written` and `writtenValue` take their type as a required argument.

DEVIATED:
- QA's end-to-end test edited (`playground/frame/both-shells.test-kit.ts`, the stepping test): after a replay is left by Forward the pill is `Paused`, not `Returned`, since entering the replay paused the program. QA rechecked with it.
- The result is shown beside the last values, not in their place as the canvas draws it: the end-to-end tests read a returned start's variables and stack.

PLAN IMPACT:
- Every caller of `written`/`writtenValue` names a type, `untyped` where it has none.
- The reopened worktree needed `npm install` beyond `own-install` (dependencies added since the outer install).

DEFERRED: none

DEBT FILED (debts.md), three of QA's lines ticked:
- "stops an endless loop while the page stays alive" fails in both shells, the same on the untouched task branch (ca6842afb0): the web page crashes; locally Stop is not followed by "Stopped" within 20 s. For the lead to place.
- A selection made from a plug-in's panel keeps the replay (`panelSessionOf` selects through `view.select`).
- What a context returned is written untyped: the interface lists the result type of the starts alone.
- Not paid, the session record's: a library frame shown alone after its caller unwound.

REVIEW (moto, r32), at 49f75f88b7:

    RE-REVIEW p2a (49f75f88b7): approve. Source diff read, nothing run; a second witness, decide yourself.
    Good: the replay has one owner (view/replay.ts): entering pauses in one place, and select leaves it in one wrapper instead of each caller remembering; programName has its home in the package.
    Two notes, not blocking:
    1. Gap in "any selection leaves it": a plug-in panel selects through panelSessionOf(view, …) (src/playground/page/panel-session.ts: select: view.select), which the wrapper in frame.tsx does not cover, so a selection made from a plug-in panel keeps the replay. Owning it where the selection changes (the replay is no replay once viewed.selection differs from the one it was entered with, as it already is for a run that is gone) would cover every caller and delete useSelectionLeavingReplay.
    2. debugger.tsx writes what a start returned untyped (written(returned)), while calls write values with their schema: a struct result shows without its name. The start`s result schema is in the interface.

QA (lufa, r33), at 49f75f88b7:

    P2a recheck of 49f75f88b7: fail, verdict changes recorded. One violation, reproduced by a failing test I committed (see git log -1, playground/panels/debugger/debugger.test.tsx "writes what a start returned as a value of the type it returns").
    VIOLATION design.md §10 "values are written as Ista writes them, a struct with its name everywhere": the new "What it returned" section writes the result with no type (debugger.tsx: written(returned)), so a start returning the unit reads "returned:none" where Calls writes "()", and a struct result would be written {…} without its name.
    repro: npx vitest run --project quick playground/panels/debugger
    observed: returned:none   expected: returned:()
    The type is at hand: interface.starts[].result.schema with types.write for a start.
    ROOT CAUSE: written() defaults its type to untyped, so a caller that forgets the type still compiles and prints; a second writer of a result beside outcome-words.ts.
    The rest of the commit holds: entering a replay pauses once and only a live playing run, a selection leaves it, the project is named by its package, a stand-in needing the person is said. Ran: quick tests of playground and src/playground (all pass but this one), biome, workspace typecheck.

QA (lufa, r33), at e25f7d7e41:

    P2a recheck of e25f7d7e41: pass, verdict approve recorded. A start result is written by its type (my reproduction passes), and written/writtenValue now take the type as a required argument, which removes the root cause. Ran: quick tests of playground and src/playground (335 pass), biome, workspace typecheck. Left as filed debts, not blocking: a context result is still written untyped (the interface lists only the starts), and a selection made from a plug-in panel keeps the replay.

REVIEW (moto, r32), at e25f7d7e41:

    RE-REVIEW p2a (e25f7d7e41, 92d13dc2c8): approve. Source diff read, nothing run. The start result is written by its schema, and the default `untyped` argument is gone, so no writer can leave the type out by oversight. Both my notes are handled: one fixed, one filed in debts.md with the context-result gap beside it. Nothing new.

RISK:
- Not re-run after e25f7d7e41: the browser tests and the slow tier (green at 49f75f88b7 but for the endless-loop test); the whole package's quick suite was not run in the reopen, only `playground` and `src/playground`.
- The endless-loop failure is unexplained.

---

PHASE p2a, reopened for merge review 1 — done

SHIPPED (71352cc9ee..ebbe6c5f7e), each finding of `research/merge-review-1.md` that is this phase's:
- Must-fix 2: `PageSession` (what any panel of the page gets) declared once in `src/playground/page/panel-session.ts`, made by `pageSessionOf(view, panel)`; `PanelSession<State> extends PageSession` adds `state`, `send`, `calls`, member for member as before. `BaseSession extends PageSession` with `viewed`, `command` (any command; it was `send`), `read`, `say`, made per panel by `baseSessionOf(view, panel, { read, say })`. `openedItem`, `describedOf`, `linkedOf` are gone; a start goes through `session.start`; no interface is read off the view.
- Must-fix 8: `variantFields`, `itemSchema` beside `shapeOf` (exported by `@istalang/ista/playground`), one `fieldDraft` in `playground/kit/form/draft.ts`.
- Must-fix 9: `callStanding`, `DUE_HELD` in `playground/panels/shared/standing-words.ts`; `PAUSED` (`view/run.ts`), `REPLAY` (`view/replay.ts`); `counted`, `countedInWords` in `src/foundation/text/counted.ts`, exported by `@istalang/ista/playground`; the ORM's own `counted` deleted.
- Of 10: the page's own state is kept in `stored`.
- Correctness 1: a wait is due by its own run's timer (`timerOf`, `view/timers.ts`). Correctness 2: a Float is read only as one is written. Each with a test seen red first.

DEVIATED, against the review's wording, each for a reason in the code:
- Must-fix 2: `BaseSession` is not a `PanelSession`: a built-in has no host half, so `state`, `send`, `calls` would be members that only refuse or are empty. The split was asked of the lead first and approved (#224874).
- `PageSession.openSource` takes what the view's does (`SourceLine`), not `Site`: a diagnostic's place has no function. A widening, so every `Site` still passes; `recording-session.ts` records a `SourceLine`. Not asked of the lead separately; in `contracts.md`.
- Must-fix 9: a call's and a timer's standing are in `panels/shared/`, not `view/`: only panels read them, and the cohesion check places such an export there. `counted` is the package's, not the kit's: the ORM's host half counts too and cannot import the kit (React).
- Two forms of counting stay (`1 call`, `one error`), as the canvas has both; one home, one plural.

PLAN IMPACT:
- A built-in panel reads `session.manifest`, `.item`, `.start`, `.select`, `.openSource`; any other command goes by `session.command` or `tell`.
- `design.md` §2.6 and §4.2, `contracts.md`, `docs/reuse/playground.md` and `text-and-positions.md` say so.
- The architecture docs of the review are the lead's, untouched.

DEFERRED: none

DEBT FILED (debts.md):
- The plural is still spelled by hand outside the playground (`src/cli/report.ts`, the vendoring commands, the checker's diagnostics).
- `src/cli/commands/dev/playground-server.test.ts` "goes on from the last event a page heard when its stream is lost" failed once in a run of the workspace's quick tier under load, and passes alone, three of three.
- By the reviewer (78dc54698c): `BaseSession` holds selection, starts, contexts and build both by the contract's name and under `viewed`.

REVIEW (moto, r32):

    RE-REVIEW p2a (71352cc9ee..ebbe6c5f7e): approve, recorded. Source diffs read and leftovers grepped; nothing run. Each rule has one home now, no second spelling left in playground/, examples/ or src/playground: variantFields/itemSchema/fieldDraft, counted/countedInWords, callStanding/DUE_HELD/PAUSED/REPLAY, PageSession under both kinds of panel (no linkedOf/openedItem/describedOf, no interface read off the view), page state on stored, timerOf by run. One debt filed (78dc54698c, debts.md), not blocking: BaseSession holds selection/starts/contexts/build both by the contract name and under viewed, and a dozen places still read viewed.selection, against the banner of base-session.ts; same snapshot, so no drift. Nit: the comment on the Float pattern in draft.ts says "with a point or an exponent" while the pattern takes plain digits too. A second witness: validate and decide yourself.

QA (lufa, r33):

    P2a recheck of 71352cc9ee..78dc54698c: pass, verdict approve recorded. Earlier findings stay fixed (defaults, Json text, lost session, busy since, a start result by its type). The two behaviour fixes hold: a wait is due only by its own run timer, a Float is read only as written; both have tests. Ran quick tests of playground, src/playground, src/definition/formats, src/foundation/text, examples/orm (74 files, 715 pass), biome on those, both typechecks: clean. Not run: slow tier, nightly, build, verify. I added no tests this round.

RISK:
- Run by me at the last code commit: build, typecheck of every project, 1086 quick tests (playground, `src/playground`, `src/definition`, `src/foundation`, the ORM), 32 browser tests, the slow tier (33), the local end-to-end tests (7, the endless-loop one passing this time), lint, cohesion, knip, citations, layers. Not run: the whole package's quick suite, `verify`.
- The reviewer's nit on the Float comment is not fixed (a code commit would stale both approvals).
- P2c and P4b are reopened beside this: `src/playground/entry.ts` gained export names here, and `BaseSession.send` is now `command`, which a sibling's change to a built-in panel would meet at the merge.

---

PHASE p2a, reopened for the merge review (r152) — done

Commits f122aa4315, 529098680d, bbcd05f1fb, then the refactor and the package commit after them.

SHIPPED, each point validated in the code first:
- Correctness 10, held. A plug-in's `report` or `titleOf` that throws is caught at the one reading (`panel-read.tsx`): the icon shows the failed mark, the place says "This panel stopped working" with the message and a reload, the tab is titled as the panel, the page goes on. Red first: `plugged.test.tsx` (report), `places.test.tsx` (title).
- Correctness 2, held. The playground's build script pins `NODE_ENV=production`. Red first: built under `NODE_ENV=test`, `page-outputs.slow.test.ts` found `jsxDEV`; it now asserts no `jsxDEV` and no path of the machine in any built script.
- Integration 3, held. The example in `playground-plugins.md` and spec §17.3 carry `place`, with its four forms.
- Quality 2, deleted: `SourceView`; a source's `spans` (`Commands['source'].result` is `{ text }`, `SourceSpan` and `source-shown.ts` gone, `SourceAsked` in `build/source-asked.ts`); `sharedExports` and `react-exports.json`; the kit's `ScopedList`, `Inset` (with `inset.ts`, folded into `list.tsx`), `Heading`; the props `Fold`/`Section` `detail`, `Card` `you`, `Segmented` `wide`. The `ScopedList` rule of `docs/reuse/playground.md` now names `Elsewhere`, as Calls does.
- Debts paid, lines deleted: `react` and `react-dom` are optional peer dependencies; the exports, as you ruled (#245532): `./language-service` dropped, `./playground/testing/run` kept and said to be the repository's own in `architecture.md`.

NOT DONE, with why:
- `Form` `first`: no page passes it, but `value-fields.test.tsx` shows a value in the form by it (the property "a value shown comes back as typed"). Without it the test would reach into the form's page state. Kept.
- `Section` `startsFolded`: no caller, but an open debt names it as the fix for the explorer's library sections. Kept.

OUTSIDE MY FILES, each the least the removed fields needed:
- `src/cli/commands/dev/`: `dev.test-kit.ts`, `playground-server.test.ts`, `project/project-builds.ts` (a comment) and `.test.ts`, `dev.slow.nightly.test.ts` (p2b's).
- `examples/orm/library/host/playground/panel-bundle.test.ts`: one line (p3's).
- `src/playground/protocol/page-commands.ts`, `session/commands/shell-commands.ts` (an import), `entry.ts` (p1c's).
- `docs/arch/architecture.md` line 36 only, two phrases.

PLAN IMPACT:
- `contracts.md:40` still lists `/language-service` as an export: yours to edit.
- `package-lock.json` changed (the peers): a sibling that touched it meets it at the merge.

DEBT FILED: none

QA: skipped, by the brief (no examiners).
REVIEW: skipped, by the brief.

RISK:
- Run: build, typecheck of every project, lint, layers, knip, cohesion, citations, 1201 quick tests (playground, `src/playground`, `src/cli/commands/dev`, the ORM's host, the site's playground), the one slow file. Not run: the rest of the slow tier, nightly (`dev.slow.nightly.test.ts` was edited unrun), `verify`.
- The kit's public surface shrank: a plug-in outside this repository using `Inset`, `Heading`, `ScopedList` or `SourceView` breaks. None exists.
