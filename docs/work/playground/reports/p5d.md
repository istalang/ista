---
status: done
---
PHASE p5d — done

SHIPPED:
- Examples: Leave request first (`askManager` left to the person, `people` stand-in), Order holds at `deliver`, Rollout at `deploy`; each with the canvas's description. `releases` host removed.
- Picker: react-aria `MenuTrigger`/`Popover`/`Menu` drawn inside the frame, the kit `Button` its trigger; title, description, closing line. The replace question is the frame's strip ("Open X" / "Keep my code").
- Pace: settable before a first start (debugger's Pause box, as the canvas); playing, the clock lingers 900 ms before a jump (`lingers` seam, 0 in tests); `Session.close` calls a pending jump off.
- Fonts: Geist and Geist Mono added by the frame (`frame/fonts.ts`); the editor set in the mono type 13/23 and remeasured as faces load. Header 56 px. Run main disabled, not absent, with no build.
- Times written and typed in the person's zone (`kit/words/times.ts`, one home; `timeTyped` moved there).
- New browser test of the site's own page: `website/src/playground/page.nightly.test.ts`.

DEVIATED: none

PLAN IMPACT:
- `src/playground/session/session.ts` is at the 400-line limit: P5a needs room before adding to it.
- P5e's `panels/clock/clock.tsx` touched (import, hint, " UTC" suffix dropped); `panels/clock/time-typed.ts` deleted. Database cells keep using the one kit time writer.
- New contract surface: `Example.description`, `EditedSource.question` / `SourceQuestion`, `PlaygroundOptions.frame: WebFrame`, `PaceWatching.lingers`, kit `Button.onPress` optional, `view/pace.ts` (`canPace`, `PAUSED`).
- Tests pin the zone: vitest `TZ=UTC`, browser pages `timezoneId: 'UTC'`.

DEFERRED:
- Before a start the timeline's Play and Forward stay disabled, as Main draws them; the Pause box is the way in.
- For the lead to rule (QA's): "stepped from its first line" is built as the first answer and first timer held, a step per line being P5b's; the per-example introduction Main draws in the Debugger is not built (introductions were removed earlier), say so in design.md §10 if ruled out.

DEBT FILED: none

QA (viru, r50):
First verdict: "VERDICT: fail (one violation, small) … 1. plan § P5d "the page's fonts loaded" / done-when … W8 — the frame is in Geist, the editor is still Monaco's default … observed: `Menlo, Monaco, "Courier New", monospace`, 12px, 18px; expected: Geist Mono, about 13/23 as Main draws it."
Verified in a browser (1440x900, Asia/Tehran, site's page): "Picker: matches ShellPicker … Question: strip under the header, header stays 56 … Leave request first, 2 askManager left to the person; Order holds at deliver; Rollout holds at deploy with its form; after an answer the clock stays ~0.95 s … then jumps. A timer played: ~0.9 s per jump, 2.8 s in all (was 36 ms). Pause box live before a first start; Order started paused holds charge's answer, Forward lets it through; the pace is kept across examples. Times in the person's zone (12:14 Tehran, not 08:44); header 56 at 1440 and 800; Run main disabled with no build."
Seen, not this phase's: "~75 ms flash of "Stopped · Panels show what they last held" in the Debugger after every pick, even when nothing ran; at 390 px the header is 61 px and the picker's button loses the word "Example" (its accessible name with it, so example-picked.test-kit's locator finds nothing there)." Not exercised: `ista dev` fonts in a browser.
Recheck: "p5d recheck: PASS, recorded herd verdict p5d approve. 95df397e7e closes the one violation: the editor is Geist Mono 13px/23px, the face loaded, and the caret stands at the text end after the face arrives (caret x 571 vs text end 572 on a 65-char line). page.nightly.test.ts passes 4/4 with the editor line now asserted. No tests added by me. Still open for you to rule, unchanged: the wording "stepped from its first line" (built: first answer and first timer held), and the per-example introduction Main draws in the Debugger (not built; say so in design.md §10 if ruled out)."

REVIEW (lavo, r49):
First verdict: "VERDICT: changes required. QUALITY — must fix 1. DRY + no double standards — the picker is a hand-rolled menu … react-aria-components … has MenuTrigger/Popover/Menu … `UNSTABLE_portalContainer`. CORRECTNESS 1. `Session.close()` does not call off a pending linger. 2. nit — status.ts `asks`: true for any async extern, also where host modules answer them all. 3. nit — fonts.ts copies the unicode ranges. 4. nit — stale comment. ROOT CAUSES: the canvas's menu was built to the picture rather than from the kit."
Recheck 3ac708b4b5: "VERDICT: approve. Both findings are closed … Nits, yours to weigh: (1) inline ref callback … (2) status.ts `asks` is still true for any async extern, also where host modules answer them all."
Recheck 98bceb9f40: "VERDICT: approve. The ref callback is stable now; nothing else changed. Read from the diff, nothing run by me."
Recheck 95df397e7e: "VERDICT: approve. The editor takes the page mono type by its variable and remeasures as faces load, with the listener removed on dispose; `--font-mono` is a @theme variable, so Monaco measuring in body resolves it too. The size and leading repeat the SourceView classes in another format, with a comment tying them: acceptable. Read from the diff, nothing run by me."

RISK:
- status.ts `asks` (left open): the first-visit line says "answer the calls" for any async extern, since before a run the page does not know which ones no host module answers.
- QA's two "seen" items (the Stopped flash after a pick; the picker's name at 390 px) are unfiled: the lead decides whose they are.
- The 900 ms linger slows any browser test that plays through timers on a real session.
- Not run: full verify; `ista dev`'s page in a browser for fonts (its nightly suite passed before the editor-font commit).
