---
status: done
---
PHASE p5h — done

SHIPPED:

- **Explorer** left of the code, by its button and ⌘B (Ctrl+B elsewhere): the project's files as a
  tree, a section per library, folded and read only, files with errors marked. In the web, new file
  and folder, rename, delete (asked first), all kept by the browser. In `ista dev` it lists and opens
  alone.
- **Tabs** over the code in both shells: a preview in italics, kept once edited or pressed twice, each
  with its scroll, and its undo where edited. A line gone to opens its file in the preview tab.
- **`ista dev`** has the code in place of the Source panel, beside the panels.
- **Sizes:** the explorer, the panels and the timeline by their edges, by the pointer and the arrow
  keys, back at a double press, kept by the browser. At phone width the explorer is a drawer.
- Browser tests of each shell show the "Done when" list; what only a page that edits can do (two
  files built together, a new one imported, a rename, a delete) is the web shell's alone.

DEVIATED: no scope dropped. Choices the plan does not make, for you to confirm:

- **A renamed file begins its undo anew** (its document's address changes). The plan's "Each keeps its
  scroll and undo" names no exception, and QA leaves it to you to rule.
- `main.ista` can't be renamed either, not only not deleted.
- The Debugger's own list of errors and its five lines of source are gone: the code beside it shows
  both. The local panels stand two side by side, with their list, only where they are wider than 760px.
- A file opened by hand while the program plays stays, until it is paused, stepped or started again.
- Open tabs are not remembered over a reload; sizes and files are.

PLAN IMPACT:

- A `build` event says `project` (entry, packages, files as last read), whatever came of the build.
  Read it for what the person's files are, and `taken` for what runs.
- `build { version }` is now a count of document changes, not one document's version.
- `useCodeLooked` is called once, by the frame, and handed down. `src/playground/protocol/runner-*.ts`
  moved to `protocol/runner/`; `code-looked.ts` and `line-marks.ts` to `playground/frame/code/`.
- **P5g:** expect conflicts in `web/editor/ista-editor.ts`, `kit/source/source-view.tsx`,
  `panels/debugger/debugger.tsx` and the moved files above.
- A playground's place must have a height of its own.

DEFERRED: none

DEBT FILED (`debts.md`):

- A start pressed while its runner loads is lost if a build is made meanwhile (P1c's session). Cause
  read from the code, not reproduced by a test of its own.
- `website/src/playground/page.nightly.test.ts`, "steps a run paused before its first start", fails
  every time: it expects a log the place looked at has not written yet.
- `trace-lines.test.ts` fails at random on line terminators in generated names.
- What is left of P5b's line on repeated readings; its part on the code is paid.
- The last review's two notes.

CHECKS: build, typecheck, lint, knip, cohesion, citations and `quick test` pass. Both shells' browser
tests pass on the final code (web run by QA, local by both). The site's page test last ran before the
QA fixes: 5 of 6, the one above failing. The ORM's page test last ran before both rounds of fixes, 3 of
3. `dev-playground.slow.nightly.test.ts` of the shop and the full verify were not run.

Commit 8362ed3af0 does not build: committed by my error, mended by 19cdfd0257. A bisect may land on it.

RISK: the merge with P5g. To watch by hand: `ista dev` on the shop, whose files are many, and a
playground embedded in a page of someone's own.

QA:

```
P5h QA: VERDICT fail. 5 violations, each with a failing test. Tests are uncommitted in the worktree.

LOCAL = ISTA_NIGHTLY=1 npx vitest run --project slow playground/local/dev-page.slow.nightly.test.ts
WEB   = ISTA_NIGHTLY=1 npx vitest run --project quick playground/web/files.nightly.test.ts
UNIT  = npx vitest run --project quick playground/frame/code/explorer/explorer.test.tsx

VIOLATIONS
1. Tabs, "Each keeps its scroll": local mode loses it when another tab is shown.
   repro:    LOCAL -t "shows each file where it was scrolled"
             (by hand: scroll prices.ista, press main.ista, press prices.ista)
   observed: first line in sight is 1
   expected: 41, where it was left (the web shell passes the same test)
2. Same requirement: in local mode a new build sends the file being read back to its top. Editing any file on disk does it.
   repro:    LOCAL -t "keeps a file scrolled where it is"
   observed: line 1 after build 2; expected: 41
3. Explorer, "the project's files as a tree ... a section per library": it follows the build in use, not the project.
   a. Local, first build has an error: no file is listed, so none can be opened from the explorer.
      repro:    LOCAL -t "where its first build has errors"
      observed: []; expected: main.ista (1 error), package-lock.ista, package.ista, prices.ista
   b. Web, a reload with an error in the code: the library sections are gone.
      repro:    WEB -t "lists the libraries"
      observed: 0 sections; expected: "library kit 1.0.0"
   c. Local, a file made and imported while a run lives: not listed until the person switches builds, though the code pane already shows the new text.
      repro:    LOCAL -t "lists a file made while"
      observed: no more.ista; expected: listed
4. Tabs, "kept once pressed twice": only the name's text hears the second press. On the row's icon or indent the tab stays a preview (also seen in Chromium).
   repro:    UNIT -t "wherever on the row"
   observed: isPreview true; expected: false
5. Sizes, "dragged by their edges" (small): a move landing exactly where the drag began is ignored, so the part keeps the size of the move before.
   repro:    UNIT -t "follow the pointer back"
   observed: 400px; expected: 140px

E2E TESTS ADDED
- playground/frame/code-in-shells.test-kit.ts: a tab's scroll, both shells (web passes, local fails)
- playground/local/dev-page.slow.nightly.test.ts: scroll over a build; files with a broken first build; a file made during a run
- playground/web/files.nightly.test.ts: libraries after a reload with an error
- playground/frame/code/explorer/explorer.test.tsx: second press on the icon; drag back to the start
- kits: prices.ista of the linked project is 120 lines now; firstLineInSight and codeScrolled in code-driven.test-kit.ts

The other "Done when" items pass in the browser tests of the shells they apply to. Quick tests under playground/frame, panels and web passed before my additions; typecheck and lint pass with them.

UNCOVERED / AMBIGUOUS
- A file renamed loses its undo (README says so); the plan's "Each keeps its scroll and undo" names no exception. For the lead to rule.
- Not run: the full suite, the website's playground page, browsers other than Chromium.

ROOT CAUSES
- 1, 2: read-file.tsx keeps one scroll box for all files and empties it while a text is read. From reading the code: the emptied box scrolls to 0, which is recorded under the file last drawn (1); for the same file nothing is put back (2). Keep the last text drawn until the next arrives, and record a scroll only for the file drawn.
- 3: the build event gives files only on `taken` and `offered`, so "what the project holds" is read from "what runs". ProgramBuilds already gives a failed build its files; Builds.shown() drops them. The latest build's files should be told on their own, and the explorer read those.
- 4: the press is the row's (Tree onAction), the second press a span's inside it: two owners of one gesture.
- 5: edge.tsx uses "pointer is where it began" to mean "not dragged yet"; that needs a state of its own.
```

```
P5h QA: pass on 19cdfd0257, approve recorded. All 5 violations are fixed at their causes, my tests unchanged. Ran: typecheck, lint, quick tests of playground and src/playground (722), web files (9) and dev page (21) browser tests, all green. Not run: full suite, website playground page. Still for you to rule: a renamed file loses its undo (README says so, the plan does not).
```

REVIEW:

```
REVIEW: phase p5h
VERDICT: changes required

A second witness, not an authority: check each point yourself and decide. I read the whole non-test diff and part of the tests; I ran one probe (C1) and neither verify nor the browser tests. Line numbers are approximate.
Sound as built: the models being the project, one ordered count of changes, the tabs as one pure store for both shells.

QUALITY — must fix
1. DRY / single source — the code looked at is read up to three times on one page. `useCodeLooked` runs in `code-pane.tsx`, `timeline.tsx` and, locally, `reading/read-file.tsx`. `useAsked` holds its answer per component, so each walks the stream's whole record (`stepsRead(stream, 0, step)`) at every place. The two shells also differ: the web editor is handed the code through `look`, the local reader derives it again.
   Direction: read it once in `FrameBody`, pass it to `CodePane` and `TimelineBar`; make `PageCode.code` a function of it, or have the reader take what `look` already gives it.
   cost if unfixed: three requests per step, three answers arriving at different times, and a third way to get marks for the next viewer.
2. DRY — `explorer-open.ts` copies `frame/timeline/controls/control-key.ts`: latest ref, capture listener, preventDefault/stopPropagation, `repeat` guard. Generalize `useControlKey` to take a chord with the platform's modifier, move it out of `timeline/controls`, and use it for both.
   cost: two global key hooks to keep in step.
3. Single source of truth — each part's limits are written twice: `limits` in `layout/sizes.ts`, and classes (`min-w-[140px] max-w-[40%]` in `explorer-place.tsx`, `min-w-[300px] max-w-[62%]` in `frame.tsx`, `max-h-[55vh]` in `tracks.tsx`). They already disagree: 55vh is of the window, `limits.timeline.most` of the frame's box, and page.css says sizes are the frame's own, never the window's. So a playground embedded in part of a page can be drawn past its limit.
   Direction: `Sized` already owns the style; let it apply `limits[part]` too, and drop the classes.
4. DRY — the module of the file shown is found by the same expression in three places: `filesNamed(x).find(({ path }) => path === shown)?.module` in `code-pane.tsx`, `read-file.tsx`, `editor-marks.ts`, and its inverse in `code-followed.ts`. Put both beside `filesNamed` in `kit/words/sites.ts`.
5. DRY — the stroked 16px svg shell is written in `explorer.tsx` (HeadButton), `explorer-place.tsx` and `tree-row.tsx`, and a 10px variant in `tabs.tsx`. One icon block in `kit/blocks/`, given its path; `tree-row.tsx`'s `Icon` is nearly it.
6. One meaning per representation — folds of every tree share one set of strings told apart by a prefix (`${words}:${folder}` in `explorer.tsx`), so `rowsOf` filters and slices it back, and the project's scope '' matches every library's entries too. Let each tree hold its own page state by its label, or a map from tree to folders; the prefix code goes.
7. DRY — `useFollowing` in `timeline/tracks.tsx` still has its own ResizeObserver for a width, while the reuse index line this phase adds says `useWidth`, "never an observer again".
8. DRY, small — "`main` is neither renamed nor deleted" is checked in `row-menu.tsx` and again in `explorer-tree.tsx`'s key handler; `TreeEditing` could answer it once. `listeners()` in `project-documents.ts` is the listener set inside `stored` (`src/playground/page/store.ts`) again.
9. Stale comments — `code-looked.ts` ("and the debugger's lines, so all three") and `line-marks.ts` ("the lines around where the debugger stands") describe what this phase removed; `file-names.ts` cites `explorer-field.tsx`, which is `name-field.tsx`.

QUESTION
- `edge.tsx`, `sized.tsx` and `sizes.ts` are a hand-written splitter. AGENTS.md asks for a library search first, and README's "Libraries, and why" records none. Was `react-resizable-panels` or the like weighed? If so, a line there with the reason; if not, look before keeping about 230 lines.

QUALITY — filed as debt
none: all of it is this phase's own, cheapest now.

CORRECTNESS
1. `code-followed.ts`, `back()` — confirmed by a probe test (removed again). A file only looked at is not shown again: look at b.ista (preview), the program stands in a.ista, then nowhere: a.ista stays. The position takes the one preview tab, so `from` is in no tab and `tabs.some(...)` refuses it. The banner and README promise the return, and a file pressed once is the usual case. The existing test covers only a kept file. That guard is there for files closed or deleted, so ask that instead of "has a tab".
2. `frame.tsx`, `EditedPage` — read from the code, not run. The deletion asked is page state that outlives its project: ask to delete a file, then pick another example with the code unedited. The question still stands, naming the old file, and Delete would remove a file of that path in the new project. It also hides the replace question (`deleting ?? question`) when the code is edited. Drop it when its path is no longer there and when another example is chosen.
3. `explorer-place.tsx` — the button's label says ⌘B on every platform; elsewhere the key is Ctrl+B. Goes away with Q2 if the chord also gives its words.
4. `edge.tsx` — a drag ends on pointerup alone. After a pointercancel `from` stays set and a mere hover resizes. `ruler.tsx` asks `hasPointerCapture`, which has no such state; use the same.

ARCHITECTURE DOC
Accurate for this phase. After Q1, "read once for every shell" becomes true of the page as well.

ROOT CAUSES
- Units were written for the new folder without a search of the sibling ones: the key hook, the width observer and the icon each had a near twin under `frame/`. The reuse index lists no key hook, which is why it was easy to miss; add it with Q2.
- Facts derived inside the component that draws them rather than once in the frame and handed down (Q1, Q4).
- State that is about a project (the deletion asked, the file to return to) held apart from what changes the project, so it goes stale (C1, C2).
```

```
RE-REVIEW: phase p5h, 2c5e846e88
VERDICT: approve

Read the whole fix diff against my findings; `playground/frame`, `playground/web` and `src/playground/page` quick tests pass (208). Not run: verify, the browser tests. As before, a second opinion: decide for yourself.

All nine quality findings and all four correctness ones are answered at their cause, and the splitter question is answered in README. The rest of the P5b line you re-filed is outside this phase; agreed.

I checked the new `container-type: size`, since it collapses a frame whose place has no height: it wins in the built CSS, and every page in the repo gives its place a height.

NOTES — not blocking, take or leave
1. `frame.tsx`: `@container/frame [container-type:size]` sets one property twice and is right only by Tailwind's output order. Tailwind 4.3.5 here has `@container-size/frame`, which is both in one class.
2. A page that puts a playground in a place with no height now gets nothing drawn. Worth a line at `createPlayground`: the place must have a height.
3. `code-followed.ts` `isWanted`: a file only looked at counts as there while the build names it, so one the build does not list (a file no module imports yet, a std module) is likely still not shown again. Read from the code, not run. Asking the project's own files would cover the first.
```

```
RE-REVIEW: phase p5h, 8362ed3af0..03d4fdd7d2
VERDICT: approve

I read the source diff and the test diffs that go with it. Quick tests of `playground`, `src/playground` and `src/cli/commands/dev` pass (746). Not run: verify, the browser and nightly tests. A second opinion, as before.

`project` as a fact of its own, apart from the builds, is the right cause-level fix: explorer, reader and `filesNamed` read one source, and the errors' special case and the guess at main's file are gone. My three earlier notes are answered too.
Checked by a probe (removed): since `filesNamed` no longer adds the files errors are in, an error in a manifest that doesn't read could have led nowhere. It doesn't: `/pkg/package` stays in `project.files`, for a wrong type and for a syntax error alike.

NOTES — not blocking; not filed in debts.md, yours to pay or file
1. `BuildShown.files` is now `ProjectShown.files` plus `changed`, and I found no reader of `changed` in `playground/` or `src/playground/`. If there is none, drop it: `files` takes the project's type, and `Builds.shown()` loses the `running` map and one of its two digest strippings. contracts.md and the "tells a change of one by its digest" comment go with it.
2. `code-pane.tsx` asks `libraryOfFile(module, build.project)`, while the module may come from the build in use. A library unlinked while the old build still stands in it would lose its "library kit 1.0.0" over the code. Read from the code, not run. Asking the build in use first, as `filesNamed` does, covers it.
```

## The merge with P5g and P5b (r2)

status: done. The branch holds P5g, P5b and the task branch as of `9468329e05`; the task's later commits
are of its docs.

SHIPPED:

- **Breakpoints are per file.** Each is drawn, pressed and kept by its own file's text, through edits,
  code no build of works and a reload; a file renamed takes its own along, a deleted one drops them.
  One browser test shows it (`playground/web/files.nightly.test.ts`, "keeps the breakpoints of each file").
- The local page's margin and the line kept in sight moved from the Source panel to the code pane.
- While the line of a place looked back at is still read, the code stays where it is: it was led back
  to the file before and on again.
- Breakpoints a page was left with stand until its session holds them: a key typed right after a
  reload could write the kept code without them (P5g's, found by the review).
- Paid: the first review's two last notes. `BuildShown.files` has no `changed` any more, and a
  library's name is asked of the build in use first.

DEVIATED: none beyond those you accepted.

PLAN IMPACT: P5g's `source-lines.ts`, `panels/shared/use-margin.ts` and `programModule` are gone:
`frame/code/reading/use-margin.ts`, `web/editor/breakpoints/` and `projectModule` are theirs now.
`web/editor/language-*.ts` moved to `web/editor/language/`.

DEBT FILED: under P1c (a start lost to a build made meanwhile), P4a (the trace reader's random test) and
P5h (a rename in the instant before the session first answers). P5b's line on repeated derivations is
reworded to what is left.

CHECKS on the final code: lint, knip, cohesion, citations, build, quick tests of the playground; in a
browser the web shell (64, by QA) and the local shell (22, by QA). Before the last fix, on the merged
code: `quick test`, typecheck of every workspace, the site's page 6 of 6 (its old failure is gone, by P5b's fix of the test)
and the ORM's 3 of 3. Not run: the full verify, and the shop's `dev-playground.slow.nightly.test.ts`.

RISK: the drag and the stepping of P5b and the pausing of P5g were tested here by their own browser
tests alone, in both shells; neither examiner judged them against their own criteria again.

QA:

```
P5h QA: pass on 427beb0641, approve recorded. My 5 findings stay fixed through the p5g and p5b merges, and breakpoints follow their own file through edits, rename, delete and reload. Ran: typecheck, lint, quick tests of playground and src/playground (772), playground/web with its browser tests (64), dev page (22), all green. Judged against P5h only: p5g and p5b were read where they meet the files, tabs and sizes, not examined against their own criteria. Not run: full suite, website playground page. Still for you to rule: a renamed file loses its undo.
```

REVIEW:

```
REVIEW: phase p5h, re-examination of 03d4fdd7d2..9468329e05
VERDICT: approve with debt

Judged: p5h's own commits and how its three merges were resolved. p5a's, p5b's and p5g's own commits were not reviewed again.

QUALITY - must fix: none. My earlier notes are paid (`changed` gone; `libraryOfFile` asks the build in use first).
Good in the merges: one read of the code for the page (clean-dev:single-source-of-truth), one kept-in-sight rule for both shells (clean-dev:dry), breakpoints per file read together with their texts.

FILED AS DEBT (added to debts.md, section P5h, NOT committed: yours to keep, change or drop)
1. Correctness, was so in p5g too: until the session first answers, `kept()` gives no breakpoints, so a key typed right after a reload writes the kept code without them. Mended by the next answer; lost if the page is reloaded, or the session never starts, before it. A probe of `projectBreakpoints` showed `kept()` empty in that state; the loss in a browser was not run. Simplest: start the reading from `left`.
2. clean-dev:dry: a margin press is put together twice (`press` in breakpoints-in-editor.ts, `onMargin` in use-margin.ts). One function in view/pace/breakpoints.ts.

NIT: debts.md, the P5b "statementsOver" item, cites `playground/view/history/line-marks.ts`; it is `playground/frame/code/line-marks.ts` now.

ROOT CAUSE of 1: the session is the source of the breakpoints, but before it answers the storage is; "not told yet" and "none" are one value (`at: []`).

ARCHITECTURE DOC: citations check passes.

CHECKS: `vitest run playground src/playground src/cli/commands/dev`: 103 files, 802 tests pass (the matching slow tests among them). Not run: verify, lint, typecheck, browser/nightly tests.

A second opinion: validate it and decide yourself.
```

```
REVIEW: phase p5h, re-examination of 156a33983f
VERDICT: approve

Both debts I filed are paid, at the cause:
1. What the page was left with is what is read until the session answers, and nothing is read of the session before that. The new test covers it.
2. A margin press is one function, `pressedAt`; `lineBuilt` and `textGiven` are gone.
The stale path in debts.md is corrected.

NIT, not blocking, not filed (read, not run): `replaced` in project-breakpoints.ts still takes what is held from `view.get()`, so a file renamed or deleted before the session first answers sends nothing, and the session then restores its breakpoints under the old module. Taking `held` from `read()` would make one source of it.

CHECKS: `vitest run playground`: 100 files, 780 tests pass. Not run: verify, lint, typecheck, browser/nightly tests.

A second opinion: validate it and decide yourself.
```
