---
description: kinds of consecutive playground places that differ in little or nothing but the toolbar words, with counts per example and the data that differs
status: active
last_updated: 2027-01-01
tags: [playground, stepping, research]
---

# Steps that change nothing

"Consecutive" is the timeline's order (arrow keys, drag), and separately what Step over/into/out/back lands on from every place. "Same" means the same editor line, words and own-code marks and values, lane, shown frame's variables and call stack.

Examples: Leave (L, manager answers at once), Leave after one 2-day reminder (LR), Order (O), Rollout (R), Timer (T), ORM Shop (S). Counts are L/LR/O/R/T/S.

## Nothing differs but words (and the playhead's few pixels)

| # | Kinds, construct | Toolbar words (after `who, line N,`) | Count | Differs in data | Second place made in | Distinguishable by drawn data |
|---|---|---|---|---|---|---|
| 1 | `answered` → `returned`, in the job of `runtime.delegate <extern>()` (askManager, notify, charge, deliver, tell, deploy) | `answered: notify` → `returned` | 4/6/3/3/0/0, timeline only; no Step way lands there | moment number and kind; `on`/`outcome` vs returned `value`; moment step (88→206, 95→192: library steps, none a stand of a shown path); job standing `running`→`returned`; ran-line marks of std files | `placesOf`, `src/playground/history/places.ts` (`stoodOn(last)`); the moments in `Moments.stood`/`#stopped`, `session/run/moments.ts` | Only the playhead's position inside the same bar. Job standing has no Contexts row; returned value shows only at the present; std marks only with that std file open |
| 2 | `stand` → `stand`, **Step back only**: two stands of the same words in one frame (`_priced`, `purchase.ista:69`) | `step 3586` → `step 3566` | Step back: S 3. Not adjacent on the timeline | step number; library ran-line marks | `PlacesStepped.#overComesFrom`, `session/run/places-stepped.ts` | Only the playhead |

## Only the Contexts row (and Calls panel) differs

Code, Variables, Call stack and the timeline bar are the same.

| # | Kinds, construct | Toolbar words | Count (timeline) | Differs in data | Second place made in | Distinguishable |
|---|---|---|---|---|---|---|
| 3 | `stand` → `saved`: a context's last line, then its end's commit | `step 1034` → `saved` | 2/2/0/0/0/1; Over, Into and Out each the same counts | standing `running`→`returned` | `placesOf` (`stoodOn(last)`, `stoodAtEnd` gives the save, not the `returned` stop) | Yes: Contexts row `running`→`returned` |
| 4 | `answered` → `awaited`: resumed by an await, awaits again on the same line (`[await sara, await reza]`; shop `main` between two SQL calls) | `answered: leave-sara` → `awaiting leave-reza` | 1/1/0/0/0/6 | standing `running`→`waiting` with its wait; shop: a new call; library marks | `placesOf`, `stoodOn(last)` | Yes: Contexts row and wait row; shop also Calls |

Not a case on the page: `answered` → `returned` of `main` itself (1/1/1/1/0/1, also the one Over/Into/Out pair). Read as past places they differ only in the Contexts row, but the second is the newest place, so the page shows the present (`lookingAt`, `history/looking.ts`): marks and Debugger change.

## Near: same line and Debugger values, the timeline moves to a new bar

| Kinds | Words | Count (timeline) | Also differs |
|---|---|---|---|
| `awaited` → `answered`, job of a delegated extern | `awaiting notify` → `answered: notify` | 1/1/3/3/0/0 | the word highlight goes (the line stays), Calls |
| `awaited` → `answered`, no word change (timer; shop SQL) | `awaiting timer` → `answered: timer` | 0/0/0/0/3/29 | Contexts row; Calls or clock |
| `saved` → `answered`, context resumed | `saved` → `answered: timer` | 0/0/0/3/0/3 | Contexts row; Calls or clock |

## Extern functions

Confirmed for asynchronous externs run through `runtime.delegate` (row 1): the job's whole body is the extern, so no shown line runs between answer and return. Every answered one in L, LR, O and R made one such pair. The synchronous extern `managerOf` made none.

## Not confirmed

- No real browser or DOM: page data was computed with the page's own functions (`runThere`, `lookedMarks`, `paceWords`, `lineStepOf`) and the session's commands; the Variables/stack read copies `view/history/stack-there.ts`. Calls, Logs and stand-in panels were compared by state, not rendering.
- Only ownCodeShown paths; only runs already ended (no live or paused stepping, held answers, breakpoints, failures, declined leave, record that dropped steps).
- A `delegate` of an `ista` function with its own lines; FormBuilder and hosted-app.
- Clock: the test's real time is frozen, so a real page's moments may differ by milliseconds of clock.

## Evidence: Leave request, consecutive timeline places

Row: `from->to kinds | line words | lane column depth | toolbar | variables`. A place is `moment[/step]`.

```
1/1->1/102 stand->stand | main:19 19:16-21:4 | start:main col0 d1 | "main, line 19, step 103" | vars changed
1/102->1 stand->awaited | main:22 22:3-22:27 | start:main col0 d1 | "main, line 22, awaiting leave-sara" | vars changed
1->3/1 awaited->stand | main:16 16:43-18:4 | context:leave-sara col1 d1 | "requestLeave(sara), line 16, step 2" | vars changed
3/1->3/3 stand->stand | main:25 25:17-25:53 | context:leave-sara col1 d2 | "requestLeave(sara), line 25, step 4" | vars changed
3/3->3/161 stand->stand | main:26 26:3-26:56 | context:leave-sara col1 d2 | "requestLeave(sara), line 26, step 162" | vars changed
3/161->3/204 stand->stand | main:27 27:3-27:20 | context:leave-sara col1 d2 | "requestLeave(sara), line 27, step 205" | vars same
3/204->3/205 stand->stand | main:28 28:3-28:14 | context:leave-sara col1 d2 | "requestLeave(sara), line 28, step 206" | vars changed
3/205->3/206 stand->stand | main:29 29:22-29:36 | context:leave-sara col1 d2 | "requestLeave(sara), line 29, step 207" | vars same
3/206->4 stand->saved | main:30 30:5-30:18 | context:leave-sara col1 d2 | "requestLeave(sara), line 30, saved" | vars changed
4->6/1 saved->stand | main:19 19:43-21:4 | context:leave-reza col2 d1 | "requestLeave(reza), line 19, step 2" | vars changed
6/1->6/3 stand->stand | main:25 25:17-25:53 | context:leave-reza col2 d2 | "requestLeave(reza), line 25, step 4" | vars changed
6/3->6/161 stand->stand | main:26 26:3-26:56 | context:leave-reza col2 d2 | "requestLeave(reza), line 26, step 162" | vars changed
6/161->6/204 stand->stand | main:27 27:3-27:20 | context:leave-reza col2 d2 | "requestLeave(reza), line 27, step 205" | vars same
6/204->6/205 stand->stand | main:28 28:3-28:14 | context:leave-reza col2 d2 | "requestLeave(reza), line 28, step 206" | vars changed
6/205->6/206 stand->stand | main:29 29:22-29:36 | context:leave-reza col2 d2 | "requestLeave(reza), line 29, step 207" | vars same
6/206->7 stand->saved | main:30 30:5-30:18 | context:leave-reza col2 d2 | "requestLeave(reza), line 30, saved" | vars changed
7->10 saved->awaited | main:25 25:34-25:53 | job:0:0:leave-sara col3 d1 | "requestLeave(sara), line 25, awaiting askManager" | vars changed
10->11 awaited->awaited | main:25 25:34-25:53 | job:0:1:leave-reza col4 d1 | "requestLeave(reza), line 25, awaiting askManager" | vars changed
11->12 awaited->answered | main:25 - | job:0:0:leave-sara col5 d1 | "requestLeave(sara), line 25, answered: askManager" | vars changed
12->13 answered->returned | main:25 - | job:0:0:leave-sara col5 d1 | "requestLeave(sara), line 25, returned" | vars same  <== ONLY WORDS
13->14 returned->answered | main:30 30:5-30:18 | context:leave-sara col6 d2 | "requestLeave(sara), line 30, answered: askManager" | vars changed
14->15/441 answered->stand | main:31 31:7-31:69 | context:leave-sara col6 d1 | "requestLeave(sara), line 31, step 442" | vars same
15/441->15/442 stand->stand | main:31 31:44-31:69 | context:leave-sara col6 d1 | "requestLeave(sara), line 31, step 443" | vars changed
15/442->15/444 stand->stand | main:39 39:3-39:28 | context:leave-sara col6 d2 | "requestLeave(sara), line 39, step 445" | vars changed
15/444->16 stand->saved | main:42 42:13-42:84 | context:leave-sara col6 d2 | "requestLeave(sara), line 42, saved" | vars same
16->18 saved->awaited | main:42 42:30-42:84 | job:1:2:leave-sara col7 d1 | "requestLeave(sara), line 42, awaiting notify" | vars same
18->19 awaited->answered | main:25 - | job:0:1:leave-reza col8 d1 | "requestLeave(reza), line 25, answered: askManager" | vars changed
19->20 answered->returned | main:25 - | job:0:1:leave-reza col8 d1 | "requestLeave(reza), line 25, returned" | vars same  <== ONLY WORDS
20->21 returned->answered | main:30 30:5-30:18 | context:leave-reza col9 d2 | "requestLeave(reza), line 30, answered: askManager" | vars changed
21->22/441 answered->stand | main:31 31:7-31:69 | context:leave-reza col9 d1 | "requestLeave(reza), line 31, step 442" | vars same
22/441->22/442 stand->stand | main:31 31:44-31:69 | context:leave-reza col9 d1 | "requestLeave(reza), line 31, step 443" | vars changed
22/442->22/444 stand->stand | main:39 39:3-39:28 | context:leave-reza col9 d2 | "requestLeave(reza), line 39, step 445" | vars changed
22/444->23 stand->saved | main:42 42:13-42:84 | context:leave-reza col9 d2 | "requestLeave(reza), line 42, saved" | vars same
23->25 saved->awaited | main:42 42:30-42:84 | job:1:3:leave-reza col10 d1 | "requestLeave(reza), line 42, awaiting notify" | vars same
25->26 awaited->answered | main:42 - | job:1:2:leave-sara col11 d1 | "requestLeave(sara), line 42, answered: notify" | vars changed
26->27 answered->returned | main:42 - | job:1:2:leave-sara col11 d1 | "requestLeave(sara), line 42, returned" | vars same  <== ONLY WORDS
27->28 returned->answered | main:42 42:13-42:84 | context:leave-sara col12 d2 | "requestLeave(sara), line 42, answered: notify" | vars same
28->29/960 answered->stand | main:43 43:3-43:53 | context:leave-sara col12 d2 | "requestLeave(sara), line 43, step 961" | vars same
29/960->29/1003 stand->stand | main:44 44:3-44:13 | context:leave-sara col12 d2 | "requestLeave(sara), line 44, step 1004" | vars same
29/1003->29/1033 stand->stand | main:31 31:44-31:69 | context:leave-sara col12 d1 | "requestLeave(sara), line 31, step 1034" | vars changed
29/1033->30 stand->saved | main:31 31:44-31:69 | context:leave-sara col12 d1 | "requestLeave(sara), line 31, saved" | vars same  <== code/debugger same: contextsList
30->31 saved->unsettled | main:42 - | job:1:3:leave-reza col13 d1 | "requestLeave(reza), line 42, ended" | vars changed
31->32 unsettled->answered | main:22 22:3-22:27 | start:main col14 d1 | "main, line 22, answered: leave-sara" | vars changed
32->33 answered->awaited | main:22 22:3-22:27 | start:main col14 d1 | "main, line 22, awaiting leave-reza" | vars same  <== code/debugger same: contextsList
33->35 awaited->awaited | main:42 42:30-42:84 | job:1:4:leave-reza col15 d1 | "requestLeave(reza), line 42, awaiting notify" | vars changed
35->36 awaited->answered | main:42 - | job:1:4:leave-reza col16 d1 | "requestLeave(reza), line 42, answered: notify" | vars same
36->37 answered->returned | main:42 - | job:1:4:leave-reza col16 d1 | "requestLeave(reza), line 42, returned" | vars same  <== ONLY WORDS
37->38 returned->answered | main:42 42:13-42:84 | context:leave-reza col17 d2 | "requestLeave(reza), line 42, answered: notify" | vars same
38->39/960 answered->stand | main:43 43:3-43:53 | context:leave-reza col17 d2 | "requestLeave(reza), line 43, step 961" | vars same
39/960->39/1003 stand->stand | main:44 44:3-44:13 | context:leave-reza col17 d2 | "requestLeave(reza), line 44, step 1004" | vars same
39/1003->39/1033 stand->stand | main:31 31:44-31:69 | context:leave-reza col17 d1 | "requestLeave(reza), line 31, step 1034" | vars changed
39/1033->40 stand->saved | main:31 31:44-31:69 | context:leave-reza col17 d1 | "requestLeave(reza), line 31, saved" | vars same  <== code/debugger same: contextsList
40->41 saved->answered | main:22 22:3-22:27 | start:main col18 d1 | "main, line 22, answered: leave-reza" | vars changed
41->42 answered->returned | main:22 22:3-22:27 | start:main col18 d1 | "main, line 22, returned" | vars same  <== code/debugger same: contextsList
```
