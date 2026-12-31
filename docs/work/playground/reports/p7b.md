---
status: done
---
PHASE p7b — done

SHIPPED:
- One top button in both shells: Build / Run main / Stop (`playground/frame/top-action.ts`, header `TopButton`). Nothing builds by itself: an edit, a file changed on disk and a margin press only tell how the texts stand (`Session.textsRead`, `textsOfProgram`); the badge says "Build N, behind your code", a tab carries the dot. Build builds and runs nothing; a running program shows Stop through an edit; after Stop what was held stays, the next start is clean; text put back reads as built.
- One build in use (`taken`), none offered: `takeBuild`, Switch, Stay, `stayedBehind`, the offered strip, the timeline's Stop and the web shell's auto-build are deleted. Event `build` carries `texts: built | ahead | failed` and `changed`; one `build { version? }` command for both shells.
- One build or one run at a time, held as a claim: `build` refused while a run lives; `start` refused from a `build` command's taking to its end, and re-decided after its runner loads.
- A build keeps what it read: `source` answers a build's own trees, never the live workspace. Which build is one rule, `Builds.shownOf`: the diagnostics and the text shown are of the build in use where the texts are its own, else of the last attempt.
- `ista dev --help` and website `tools/cli.md` say nothing builds by itself.
- Browser tests rewritten and run once by file: web-shell, files, end-to-end (web); dev-page, dev.slow, page-outputs (dev).

DEVIATED: none from the plan. Interpretations made, for the lead to rule on:
- Build after Stop cleans the ended run's panels at Build, not at the next start (a good build is taken at once, a clean state on it).
- `start` is refused while a build is asked for or made ("A build is being made: start once it is."): the mirror of the build's refusal, not written in design-next.md; now in contracts.md §3 and §7.
- A file made on disk while a program runs is listed only after Stop and Build: the explorer lists the last build's project.

PLAN IMPACT:
- `BuildMade.told` is required; `buildOf` (test kit) builds through `ProgramBuilds` as shells do, so every test build carries its project.
- A shell's `source` handler takes `SourceAsked` (`{ file, of: 'inUse' | 'attempt' }`); the session fills `of`. The page's command is unchanged.
- `ProgramBuilds.none` / `textsOfNone` are gone: `pending` and `textsOfProgram` take `ProgramAsked | NoProgram`. `ProgramBuilds.modules` (unused) removed.
- Breakpoints no longer map to an "older build that still runs": there is none.
- P7a's kits touched only where they pressed the timeline's Stop (`frame/both-shells.test-kit.ts`, `frame/loop-stopped.test-kit.ts`).

DEFERRED: none

DEBT FILED: none

QA (diro, r106), final, verbatim:
Recheck of p7b at 8d39ca3dcd: PASS, and it settles the first ambiguity I reported.

VERDICT: pass
VIOLATIONS: none

- The text shown and the errors now follow one rule, written in contracts.md §3: the build in use where the texts are its own, else the last attempt. An error's line is of the text shown.
- The page asks again when the standing changes, so a text put back is read again.

CHECKED AT THIS COMMIT
- 347 quick tests of the session, build, dev, web session, code pane and header pass, your new one among them; every typecheck is clean.
- playground/local/dev-page.slow.nightly.test.ts in Chromium: 22 of 22.

NOT RUN: the web page's browser tests since 1f71cd55b8 (`source` is local only); files.nightly and web-shell.nightly at any commit.

STILL OPEN, for the spec, not blocking: after a failed text is put back, a new edit brings that attempt's errors back. Its text now comes back with them.

(Earlier QA rounds: changes at 5d0ea5cd4c — source after a put back, build/start overlap, two stale help texts; changes at d49a5f57f2 — a file only a failed build read could not be opened; pass at 1f71cd55b8 with end-to-end.nightly 18 of 18 in Chromium.)

REVIEW (hare, r105), final, verbatim:
p7b recheck of 8d39ca3dcd. VERDICT: approve. The rule now has one home (Builds.shownOf): the diagnostics and the source text are of the same build, and the reader reads again when the standing changes, not only at a new build. The new test holds the case I reproduced. One consequence to know, not a finding: while the texts are failed or ahead of a failed attempt, a run line is drawn on that attempt text, which the page already flags as may have moved. Nothing of mine is open. Checked: 764 quick tests pass (src/playground, playground/{frame,panels,view,web}, src/cli/commands/dev), layers clean, typecheck of the root and playground printed no errors. Not run by me: Biome and the browser tests.

(Earlier review rounds: changes at 2fcb3c4c32 — `source` read the live workspace, "newest build" naming, optional `told`, no-program dispatched twice, a build whose making threw could not be asked again; changes at 1f71cd55b8 — a failed build's errors marked on another build's text. All paid.)

RISK:
- Spec question left open by QA: after a failed text is put back and then edited again, the failed attempt's errors (and its text, under `ista dev`) come back, as "the last attempt's" words it. The human may want them gone.
- While texts are failed/ahead of a failed attempt, a run's line is drawn on the attempt's text, flagged "may have moved".
- files.nightly and web-shell.nightly were run by me once (green, before the QA fixes), by no examiner; the web's end-to-end was last run at 1f71cd55b8. The last two commits touch `source` (local only) and the reader's key.
- session.ts sits at the 400-line cap.
