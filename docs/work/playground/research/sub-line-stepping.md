---
description: Sizing of sub-line stepping in the playground's debugger, a step per instruction of a line and a column range highlighted, with the evidence it rests on
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, research]
---

# Sub-line stepping: evidence and sizing

Asked: Step executes the several instructions of one line one by one (`a = f(x) + g(y)`,
`foo(bar(1), baz(2))`, `x.map(...).filter(...)`, two statements on a line, an `await` inside an
expression), and the editor highlights a column range, not the whole line.

Research only; no code was changed and nothing was run.

## 1. What a recording build emits per step

- **The unit is the statement, not the line.** Lowering writes a `statement` instruction where each
  statement begins: `src/compiler/lowering/flow/statement-starts.ts` (`statementBeginnings`), from
  the checker's `FlowBlock.starts` (`src/compiler/checker/surface/flow/flow-ir.ts`,
  `StatementStart { before, statement: SyntaxNode }`). What counts as a statement (flow-ir.ts
  banner of `FlowBlock`): "a statement of a block, a block's tail and a lambda's expression body
  where each stands, a loop's header once per pass, a `for` also where it stands ..., and a
  `select`'s case that binds".
- The instruction (`src/definition/instructions/recording.ts`): `defineInstruction('statement', {})`,
  "Its span is the statement's". It has no operands.
- Codegen (`src/codegen/instructions/recording.ts`): `statementTold(at)` writes
  `rec?.step(F, ${at});`, where `at` is the instruction's index in its entry. A written call gets
  `rec?.calls(F); ` before its line (`callAnnounced`), **with no position**. Frames: `rec?.enter` /
  `rec?.start` / `rec.leave`. Variables: `rec?.set|cell|reference(F, at, value)` after each
  instruction that may have written one (`changesTold`).
- Recorder (`src/runtime/run/compiled/recording/recorder.ts`): `step` tells
  `{ kind: 'statement', frame, at }`; `calls(frame)` only sets `#announced`.
- Events (`src/runtime/observer/record.ts`, `RecordEvent`): `call { frame, function, parent?, inputs? }`,
  `statement { frame, at }`, `set`, `return { frame, value }`, `unwound`, `of`, `restored`.
  **A call and a return carry no position**: neither the caller's instruction nor a span.
- **The mark carries an instruction index, turned into a start offset only.** Debug info
  (`src/codegen/program-debug.ts`, `sourcesOf`): `offsets: entry.spans.map(({ start }) => start)`;
  the end is dropped. The session reads it late (`src/playground/session/record/named.ts`,
  `statementSite` → `siteAt(name, module, lineStarts, source.offsets[at])`), giving a `Site`
  (`src/runtime/observer/sites.ts`): `{ function, module, line, column }`, one-based, **no end**.
- So today: two statements on one line already give two marks with different columns; the calls
  inside one statement give `call`/`return` events with no place in the caller's line.
- Which calls are told: `written` on a `call` (`src/definition/instructions/calls.ts`): "set on a
  call its code's author wrote as one"; an operator's, a conversion's, an iteration's are not.
- A told entry is not optimized (docs/arch/definition.md, "Recording": "left as lowering wrote
  it"), so instruction order is source evaluation order.

## 2. `Place` and everything keyed by line

- `Place` (`src/playground/protocol/seen/place.ts`) is `{ moment, step? }`: **a step number, not a
  line**. A finer place needs no new type.
- `RecordedStep` (`src/playground/protocol/record/record-protocol.ts`): a `statement` has
  `site: Site | undefined`; a `call` has `function`, `parent`, `inputs`, no site.
  `FrameShown.site` is the frame's last statement's (`shown-steps.ts` `frameRead`, `held.at`).
- Line as the identity of a step:
  - `src/playground/history/lines.ts`: `isSameLine` (module + line, column ignored); `linesOf`
    keeps statements only, banner: "every call is a step passed over"; `lineStoppedOn`,
    `lineStoodOn`.
  - `src/playground/history/stepping.ts`: `isStoodOn` (same frame + `isSameLine`), banner: "No step
    stays on its line: what one line runs over and over ... is one line to go over"; `back` lands
    "where that line was first begun, of the times it ran in a row"; `over`/`into` skip
    `isStoodOn` lines.
  - `src/playground/history/places.ts`: `stepsLandable` drops a line begun twice running in one
    frame (`before?.frame !== line.frame || !isSameLine(...)`); `stoodFrom` merges the lines at a
    stop with the stop's moment by `isSameLine`; `placesOf` `ran: its.stood.length > 0` is the
    "began no shown line" answer.
  - `src/playground/session/run/places-stepped.ts`: `#lineOf` filters `!isSameLine(site, not)`
    (Next context passes a wait resumed on its line); `#placeAt` uses `stoodFrom`; `#standing`
    uses `lineStoppedOn` / `lineStoodOn`.
  - `src/playground/session/pacing/step-to.ts`: nothing by line itself; it asks `places.of` and
    `pacing.hits`.
  - Breakpoints (`src/playground/session/breakpoints/breakpoints.ts`): `Breakpoint { module, line }`,
    `breakpointKey`, `statementLinesOf` (line → least column of a statement on it), `#stopsAt`
    `line: (stood) => columns.get(key) === stood.column`: a hit is the line's first statement,
    matched by column. `hits.ts` `#places` reads `linesOf(...)`.
  - `src/playground/build/lines-moved.ts`: breakpoints follow lines across builds.
  - `src/playground/page/view.ts:85`: a position's line compared by `isSameLine`.
  - `Moment.site` (`src/playground/session/run/moments.ts`): a stop's own site (a wait's), line and
    column.
- `StatementRecord`'s `changed` / `over` (`record-protocol.ts`): what a statement changed is the
  `set`s up to its frame's next statement; `over` is "the next of its frame that is no call". Both
  assume the `statement` event is the only non-call step of a frame.

## 3. The page

- `playground/frame/code/code-looked.ts`: `CodeLooked.at: Site | undefined`, from
  `looked.moment.site` or `lineStoodOn(ran)?.site`.
- `playground/frame/code/line-marks.ts`: `Marks.marked: ReadonlyMap<number, LineMark>`, keyed by
  line number; `lookedMarks` sets `site.line → 'ran'`, then `stood.line → 'replay'`;
  `standingMarks` sets `stood.line → 'at'`. Values written beside a line are keyed by line too.
- `playground/editor/marks/editor-marks.ts` (`marksIn`) and `code-followed.ts`
  (``on = `${at.module}:${at.line}` ``; `goTo(file, { line, column })`) are by line.
- Monaco: `playground/editor/widget/ista-editor.ts` `decorationsOf`:
  `range: new Range(line, 1, line, end)`, `isWholeLine: true`, `className: drawnAs(mark, old)`.
  **Whole-line only**; the one `inlineClassName` is the dimming. Classes in
  `playground/kit/source/line-mark.ts` (`LineMark`, `markClasses`); the read-only
  `kit/source/source-view.tsx` draws by the same classes.
- Timeline: `playground/frame/timeline/model/columns.ts` lays out whatever places the session's
  `places` gives, evenly, `apart = 10` px up to `widest = 640`, then one a pixel. It knows no
  line: more places are more ticks in a column, with no change there.

## 4. The Definition and codegen

- `src/definition/tables/functions.ts`: `spans: z.array(span)`, "The source each instruction was
  lowered from, by its position", `span = { start, end }`. **A full span per instruction.**
- Lowering gives each instruction the span of the flow operation's node
  (`src/compiler/lowering/flow/operations.ts`, `call-operations.ts`: `const { span } = site`), so
  a call instruction's span is its call expression's.
- Codegen's instruction handlers get `at` (`src/codegen/instructions/index.ts:193`,
  `statement: (_, __, at) => statementTold(at)`); the `call` handler is
  `(scope, i) => callAnnounced(scope, i) + callLine(scope, i)` and takes the same third argument
  if it asks. `entry.spans[at]` is in reach at every call site.
- Not verified: what span a chained method call's node has. If it is the whole chain from its
  receiver, `x.map(...).filter(...)` highlights a growing range, not the method alone.

## 5. Tests pinning line-granular behaviour

36 test or test-kit files mention step lines or the line-stepping units (grep for
`site.line`, `line: N`, `stepTo`, `stepLanded`, `placesOf`, `linesOf`, `lineStoodOn`,
`isSameLine`; about 7,500 lines). The main ones:

- `src/playground/session/stepping.test.ts`, `stepping-on.test.ts`, `stepping.test-kit.ts`
  (walks are asserted as line numbers, `walked`).
- `src/playground/session/places.test.ts` (each step explored from each place).
- `src/playground/session/breakpoints/breakpoints.test.ts`, `hits.test.ts`.
- `src/playground/session/record/statement-record.test.ts`, `stack-at-lines.test.ts`,
  `library-lines.test.ts`, `record-limits.test.ts`.
- `src/playground/page/view.test.ts`, `page/held/run-walked.test-kit.ts`.
- Page: `playground/frame/code/line-marks.test.ts`, `marks-of-statements.test.ts`,
  `marks-real-run.test.ts`, `playground/editor/marks/code-followed.test.ts`,
  `playground/frame/timeline/timeline.test.tsx`, `seek.test.ts`,
  `playground/panels/debugger/debugger.test.tsx`, `real-run.test.ts`,
  `playground/view/pace/controls/steps.test.tsx`, `out-real-run.test.ts`.
- Compiler side: `src/compiler/recording.test-kit.ts`,
  `src/runtime/run/compiled/recording/recording.test.ts`.

## 6. Cost at run time and limits

- A mark is one `rec?.step(F, at)` call and one event object `{ kind, frame, at }`.
- Measured (docs/work/playground/decisions.md:467): "none seen on the shop; 2.3 times the run
  time on a loop of map/filter/join (the worst case), in the playground's recording build only".
- Windows (`src/playground/session/run/run-kept.ts`): `stepsKeptUnlessSaid = { authors: 10_000,
  others: 100_000 }` steps per stream; calls and returns count as steps already.
- Runner (`src/playground/runner/told-record.ts`): `stretch = 512` events, `between = 250` ms; a
  flood is told as state.
- A run stops only between stretches (docs/arch/playground.md, Breakpoints: "Rejected: stopping
  inside a stretch"), so sub-line steps of what already ran are replay, as line steps are.

## Estimate (mine, not evidence)

### Smallest coherent design

The record already holds the sub-steps: every written call is a `call` event in order, and two
statements on a line are two `statement` events. What is missing is where a call stands in its
caller's line, and an end for every span. So no new instruction and no new event:

1. **Codegen + recorder:** `rec?.calls(F, at)`, and the `call` event carries the caller's
   instruction (`at`). No event is added, so the windows and the run's cost stay.
2. **Debug info:** `FunctionSource` keeps each instruction's end beside `offsets`, in a
   recording build.
3. **Protocol:** a step's site carries a range (end line and column); a `call` step gets the site
   of the call expression; a caller's `FrameShown.site` is its open call's range.
4. **History:** the identity of a stand becomes the span (module, start, end), in one home:
   `isSameLine` becomes "same spot". A written call from a shown frame becomes a place
   (`linesOf` → statements and written calls). Over stops at the next spot of the frame; into
   enters the call stood on; an `await` already is a moment with its own site.
5. **Breakpoints stay by line,** the line's first statement.
6. **Page:** `CodeLooked.at` carries the range; `decorationsOf` adds one ranged decoration
   (`className` on a real range, no `isWholeLine`) beside the line mark; the kit's read-only view
   the same.

### Files that would change

- `src/codegen/instructions/recording.ts`, `instructions/index.ts`, `program-debug.ts`
- `src/runtime/run/compiled/recording/recorder.ts`, `src/runtime/observer/record.ts`,
  `observer/sites.ts` (or a ranged site in the playground's protocol)
- `src/playground/build/record-names.ts`, `session/record/named.ts`, `shown-steps.ts`,
  `statement-record.ts`, `record/calls-held.ts`
- `src/playground/protocol/record/record-protocol.ts`
- `src/playground/history/lines.ts`, `stepping.ts`, `places.ts`,
  `session/run/places-stepped.ts`, `session/breakpoints/hits.ts` (reads `linesOf`)
- `playground/frame/code/code-looked.ts`, `line-marks.ts`, `editor/marks/editor-marks.ts`,
  `code-followed.ts`, `editor/widget/ista-editor.ts`, `kit/source/line-mark.ts`,
  `source-view.tsx`, `page.css`
- Docs: `docs/arch/playground.md` (Stepping, The record), `codegen.md`, `definition.md`,
  `runtime.md`; the tests of section 5.

Size: a phase of its own, about the size of the timeline filter (p12). Most of the work is the
stepping rule and its tests, not the compiler.

### Risks

- **The stepping rule is the cost.** "No step stays on its line" is what makes a loop or a block
  written on one line one step; by span, `xs.map { it + 1 }` stands on the block's body once per
  item. Needs a ruling: sub-steps by default, or a second, finer step beside the line step.
- **Operators and conversions are no steps:** `a + b` with no written call is one step, unless
  natives are told too, which costs every run (decisions.md:36).
- **What a span covers:** a statement's span of an `if` or `for` is the whole construct, many
  lines; a chained call's may begin at its receiver. The highlight may need the header or the
  callee's name, which the Definition does not keep apart.
- **A call told late or dropped from the window** has no `at`: the stand falls back to the line.
- **Timeline density:** more places per stretch; a column is capped at 640 px.
- **The places test explores each step from each place:** more places, slower and wider test.
- **Arguments run before the call's event:** standing "at `foo(...)`" comes after `bar(1)` and
  `baz(2)` ran, which is right for evaluation order but must read so in the highlight.
