---
description: how a playground's session, runner and page fit — where each runs, the two protocols, builds, the one run, pacing, the statement record and `ista dev`; read before changing src/playground or writing a shell or a transport for it
owner: tech-lead
status: active
applies_to: ista
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, session, runner, host-modules]
---

# The playground

`src/playground/` runs a program under a person's hand. It knows no environment: a shell (`ista dev`,
a page's workers, a test) gives it runners, the time and builds. A playground is a mock of whatever
the program runs on: what a host module adds to one is `docs/arch/playground-plugins.md`.

```
page ──commands──▶ session ──turns──▶ runner (a thread or a worker; the one thing a stop kills)
     ◀─numbered events──        ◀─what happened──   the program, its host modules, the runtime
```

## Where each part runs

| Part | In a web page | Under `ista dev` |
| --- | --- | --- |
| Page | the browser tab | the browser tab |
| Session and compiler | a worker | the CLI's process |
| Language server | the session's worker, on its workspace | the CLI's process, one a page's connection, each on a workspace of its own over the disk |
| Runner: the program, its host modules and their host halves | a second worker | a worker thread |
| Source | the project's files, edited in Monaco with its own language-server client, kept by the browser | the project's own files as the disk holds them, edited in the same editor and saved to the disk; watched |
| Programs | the examples the page gives, each with its host modules | the project's, its manifest's hosts |

The language service's workspace is the one owner of the texts and their checked program; a build
is made from it. Under `ista dev` a build is of the disk alone: what a page typed and did not save
is its editor's workspace's, never the builds'. A package may hold several programs, so mocks against a real backend are two
programs listing different hosts.

## Invariants

- **The page holds no state of the run.** Every event carries the whole of what it tells, so a page
  is the fold of the events it heard (`page/held/projection.ts`), and a second page, a test and an agent
  read the same. What a page keeps is its own: the place looked at, the selection, the panel
  opened, the source shown.
- **A start and a context are two kinds,** never told apart by a name: a host names its starts
  and a program its contexts, so one name may be both. Whatever names who ran something (a call,
  a log, a timer, a context's parent, the selection) is a ref, `{ start } | { context }`, or
  `{ job }` where a job's live code did it (`protocol/ran-by.ts`): a context a job made names that
  job as its parent, and `trackOf` says whose track it is.
- **One path for every answer.** A module's result of an asynchronous extern is told to the
  session, never given to the program: the session lets it through (`settle`), as it does a
  person's, so it paces both, and checks both against the call's type by the build's own schemas.
  A synchronous extern can't be held: it runs in its module and is only told.
- **One thing at a time, each once nothing is ready.** The runner applies one turn per admission
  of its paced run and says when it is quiet; the session acts only on a quiet that follows its
  last turn. The clock is the session's: the runner's never moves by itself.
- **A runner serves one run of one build.** A clean start is a new runner, which loads each host
  module anew. Killing it is the one stop there is, so an endless loop stops too.
- **A value crosses as canonical JSON text** and a time as a number of milliseconds, between
  runner, session and page alike: the runner is the edge that converts from and to the runtime's
  values, times and names (`runner/told.ts`). **The statement record is the one exception:** its
  events cross as the runtime made them, since a run tells millions and a page reads a screen, and
  the session converts what is read (`session/record/`). A wait's time is converted by one
  function at both places (`timeTold`).

## Protocols

Both are types (`protocol/`), the same in both shells, with what the two sides must agree on beside them
(`agreed.ts`: the version, how much is held).

- **Session ↔ runner:** the session asks, numbered; the runner tells. `quiet` names the last ask
  applied; "nothing else can happen" is a quiet after the last ask sent, no call open and no
  stand-in needing the person, and only then may play move the clock. A command to a stand-in and
  a ping take no turn. **Busy is an unanswered ping,** never silence: an idle runner is silent too.
  A killed runner is heard no more, which its handle alone sees to (`runner/runner-handle.ts`), and
  settles all that was asked of it: a start that waited for it to load goes on in the build that
  took its place, or is refused.
- **Page ↔ session:** commands, each answered (`done` or `refused` with words, never a thrown
  error), and events numbered `<session>:<n>`. A stream's first message is a hello; asked from the
  last id heard it goes on from it (`resumed`), otherwise it starts with what stands and the page
  drops what it held. A command names its session; another's is answered `wrongSession`.
  The hello says the version its session speaks (`protocolVersion`): a page reached by a server of
  another reads nothing of it, loads itself again once, and refuses commands with why.
- **The log is bounded** (`session/event-log.ts`): of what stands it keeps the latest per thing,
  of the logs the last ten thousand (`passingKept`, as many as a page holds, so one that stayed
  and one that came back show the same), and every moment and every `run` event whole. An
  event telling how a thing already stands is not told again, and a clean start drops what a run
  told.
- **`Transport`** (`page/transport.ts`) is the one seam a page is written against: in-process,
  over HTTP to `ista dev`, over a worker's messages. One that can lose its session says so and why
  (`lost`: out of reach, or of another version, which only loading the page again cures) and goes on
  trying by itself; the view holds it (`Viewed.lost`) and the frame says it. The others have no
  `retry`.
  No command waits on a session that is gone, or was never reached: it is refused.
- A place in the code is a `SourceLine`; what is awaited has one shape (`Awaited`), a wait's and
  a recorded future's alike: a union by kind, a timer with the id of the future it fills in its
  run, so two of one instant are two. What fires is an instant (`TimerNamed`), never one timer.
- **A fact is said once on the wire:** a failure is `Failure` (its trace read into lines by the
  runner), a start says `isMain` (its name is the session's own spelling, which no reader
  parses), and a moment says what happened while its `stood` says how the stream stood from it:
  what it awaits, what it returned, why it failed. A page holds a run's moments with no hole.

## Builds

Numbered as made (`session/builds.ts`). **One build is in use, and nothing builds by itself**
after a shell's first build: not an edit, not a file changed on disk, not a breakpoint pressed.
A build is the person's `build` command, one for both shells, refused while a run lives, as a
start is from a build's asking to its end; a good
one is taken as it is made, a clean state on it, and one that fails leaves the last good one in
use. One alike the one in use changes nothing. So no build is ever offered beside another.

How the texts stand against the build in use is one derived word (`build.texts`): `built`,
`ahead` (they differ, no build of them tried) or `failed` (they differ, the last attempt at these
very texts failed). A shell tells the session what its texts read as at each change
(`Session.textsRead`, of `textsOfProgram`, which builds and keeps nothing); the comparison is with
the build in use, never with the last attempt, so text put back reads as built. `build.changed`
names the files that differ. The diagnostics told are the build's in use while the texts are its
own, else the last attempt's: an editor's own squiggles are live, a page's lists are a build's. An attempt is forgotten once the texts are the build in use's own again: its errors are of a text that is nowhere.

Its maker gives a build as one to make, known at once where something moved, and a shell makes it
inside `Session.building`, so a page tells a build under way from none, only when one is. Every shell makes them by one unit (`build/program-builds.ts`): a
build is told by its sources' digests and its hosts, one alike the last is not made, every module
of the program is a file of it, and a source is shown by the path a build names, as that build read it. Which build is one rule, the diagnostics' own: the one in use where the texts are its own, else the last attempt, so an error's line is of the text shown. The project as the last build read it (its
files, its packages, the module it is rooted at) is told apart from the builds, a failed one's
too: what a person's files are does not wait for a build to run. A playground's
build always records and exports every start and every exportable public constant.

## The run

- **One at a time.** A runner is made as a build is taken and loads it at once, so the stand-ins
  show their panels, and what refuses every start is known, before anything starts. The run
  begins at the first start and holds everything started since.
- **A clean start** is a new runner: stand-ins anew, the record emptied, the clock back to the real
  time; pause or play and what the person typed are kept. A start after a run ended, `main` while
  one lives, a build taken and trying again are clean; any other start joins the run.
- **A run ends** when it is stopped, when a call is answered with a crash, when the program
  panics (`RunEnd`'s `panicked`, `by` who did, a `RanBy`: `main`'s start, or a job no start
  serves), when its runner fails, or by itself once everything started is over and nothing of a stand-in's
  holds it open. An ended run is kept, read only, until the next clean start.
- **Only a person begins a live run anew** by starting `main`. A stand-in's start of it is refused
  then: it is made anew with the run, so one that starts `main` as it connects would never end.
- **A start is answered with what it began** (`Commands.start`): a start, or the context an
  `ista` function runs in, which the session alone knows. Such a context says who asked its
  start (`startedBy`, a person or a stand-in), and its name is the session's key, so a page names
  it by its function and its number.
- **Contexts go on after the starts return:** the runner is asked to serve them. A context that
  panics is failed, with its error; the run goes on unless `main` panics with it. The run serving
  them is no start of the session's: a job's panic ends it as a start's does (`PacedTold.ended`,
  by the name the session gave it), and the run with it, as that job's panic.
- **What is kept of it** (`session/run/`): every external call (open; answered, held; done; never
  answered, once its run crashed or ended) with who made it, its line and who answered; each start
  and context with its state and waits; the logs. A wait carries no time, so it is stamped when
  first heard. A wait on a call belongs to the panel of the module implementing it.
- **A context that returned** stands `returned` with its value, which its commit tells (runtime
  `Commit.calls`: each call into it that began and each that returned): one waiting on nothing
  with no return told is `resting`, and one whose commit says a call is still open runs. What a
  start or a context returned has one shape, `returned`, a value as the record shows one.
- **A failure that came into a stream as it waited** (a crash let through) is told where it
  waited: its `failed` moment at the wait's line, its error naming the wait's frame.
- **A delegated job is a third who ran** (`RanBy`: a start, a context, or a context's job by its
  number and attempt, `protocol/ran-by.ts`): its steps, moments, waits, logs and calls are its
  own, from where the runtime says it began to where it ended (returned; `failed`
  where a crash came into its call or its own code panicked, told before its start; or
  `unsettled`, keeping its waits where its run's end left them open, none where it was let go of
  as the run goes on), and its `delegate`'s line is told with it (`delegatedAt`),
  the last row of its stack. It is on its context's track (`trackOf`): named as its context
  and stepped as its context's. The timeline draws it in a lane under that context's row
  (`playground/frame/timeline/model/lanes.ts`), in the look of live code, one line from its beginning to
  its end. A lane is one function's: each job takes the first lane of the function it runs whose
  last job was over before it began, so a function has as many lanes as its jobs were ever alive at
  once and jobs of two functions never share one. A lane is named by the call its job runs
  (`runsWords`, a context's rule: `test("europe")`, bounded, the function never cut), told with the
  job as a context's is (`StatementRecord`: the one call of its `delegate`'s block with its inputs,
  else the block), the whole call and where it was delegated in the name's title; each row is read off the run in `model/rows.ts` beside it.
  A lane, and a context's row, is tied by a dotted line to the row of what made it (a job's
  context, a context's `parent`: a start, or the very job), at the mark of the last stretch its
  maker ran before it began, and back from its end to the stretch that went on with its result
  (`model/links.ts`); where nothing of its maker is drawn, to the maker's maker, with no line back.
  A job whose own code stands on no line (what it was delegated gave a future back and returned)
  stands on its `delegate`'s at every moment (`Moments`, `lineWithNone`). What awaits a job says
  which (`Awaited.job`), so a future of one that made no call is read by how the job stands; and
  a panic of a job ends the run as that job's (`endedByFailure`), whichever live run served it.
- **What a run's end leaves open** is told as it ends, standing on what it awaited: a start not
  over is `unsettled` at its wait, keeping its waits as a context left open keeps its own, and a
  crash let through to a call a context's job made failed that context, told before the start
  that awaited it. Starts and contexts are one map of streams, ended by one function.
- **The wait a stream stands on** is the first naming a frame, else the first
  (`history/waits-stood.ts`), for the session's moments and the page's stack alike.
- **Moments** (`session/run/moments.ts`) are the run's one history, over every start and context:
  began, called, awaited, answered, saved, returned, failed, unsettled, each numbered in one
  order with its stream's step and the clock's time as it happened. Read off what each change of
  a stream tells (a commit's calls, a start's end, its waits gone and standing), told as the
  runner goes quiet, once, and kept whole for the run's life. A context's own commits are its
  saves, the runtime's bookkeeping commits left out, each told after the end of the stretch it
  saved; a stretch that failed is a failed moment, never a save. What a call returned is its
  `returned` moment's own, whether or not its stream came to rest by it.
- **Every step has an owner** (`ownerOf`, `history/stretches.ts`, the one search): the stop of
  the stretch it ran in. A start that awaits a context runs nothing of the context's jobs, so its
  line breaks at that wait whatever the clock did.
- **Start** begins a host's start of a function that runs live, and calls one that runs in a
  context into a context of its own (`<key>#<n>`), by what the interface says each is, in the
  build in use. A person is offered the program's own functions alone
  (`build/own-starts.ts`).
- **One rule for locations:** a site is the line that really ran, a library's
  too, and only what the std does stands at the line that called it. A build lists every file it
  was made of, a library's and the std's (`std:time.ista`) among its own, read as any other and only
  the person's edited. A call alone says a second line,
  `authorSite`, the person's that led to it: a library makes all its calls at one line of its
  own, so that is the line a row of calls shows and links (the kit's `CallLink`).

## Pacing

Every answer and every timer reaches the program through the session (`session/pacing/index.ts`), in two
states for the whole program.

- **Playing:** answers pass as they come, and timers already due. When nothing else can happen and
  nothing waits for the person, the clock jumps to the next timer, after staying about a second
  where it is (`lingers`, a session's seam: 0 where nobody watches), so a person reads where it
  goes and a run of timers alone is not over as it starts. Only that jump waits.
- **The pace is kept across runs,** and can be set before a first start: a run started paused
  holds its first answer and its first timer.
- **A run begins at the real time of its first start** (`Pacing.begins`), not as its clean state
  was made, which a page may leave standing for hours. A clock a person set meanwhile stays.
- **Paused:** nothing passes: an answer given meanwhile is held, a timer come due is held. One step
  lets exactly one through: held answers first, in the order given, then the earliest timers, one
  run's timers of one instant together (apart, a `select` could decide as no real run would). A
  step taken while playing pauses first.
- **The clock is moved by hand** by an amount, to a time or to a timer, never back. The timers
  passed fire in order, or are held when paused; one let through late fires at the present. While
  playing, the clock on its way stays up to a second for each call a module may be answering
  (`answersWithin`), since the program may set an earlier timer once answered; no longer, since
  the timer ahead may be that call's deadline. A module slower than that answers late. A
  breakpoint come to on the way ends the move there, told with the stop (`hit.cutMove`): Play runs
  the program on and moves no clock, so the rest is the person's to ask again.
- **The timers that wait are read off what stands awaited** (`timersWaiting`,
  `history/waits-stood.ts`), by the session's pace and by a page alike, at the present as looking back (`timersOf`,
  `page/held/timers-due.ts`), so no event tells them: every timer
  something awaits, by its own name, two of one instant being two rows that fire together. One
  that lost a `select` is still the runtime's, and nobody's to wait for; the runner tells none.
- **A stand-in's own plumbing is no stop:** the answer of a call it lists nowhere (`CallWords.listed`) passes by
  itself, paused too, and no step is told or spent at it. Where the run stands at a breakpoint
  nothing passes, so it waits there and passes as the person goes on, by a step or by play.
- **A run stands at a breakpoint however it came to it:** stopped there by play, or by a step
  that passes it or lands on its line, whose end and whose standing are one act
  (`session/pacing/step-to.ts`), so nothing passes in between.

## Stepping

A step of a debugger is one command, `stepTo`: from a place, in one stream, `back`, `over`, `into`
or `out`. The session answers where it stands, for what already ran and for what the step lets
run alike. No step goes to "the next context": into enters the one a line starts, and any other
is a row to press.

- **A step stands on a statement or on a call written in it, never on a line** (a *stand*,
  `src/playground/history/steps/stands.ts`): `foo(bar(1), baz(2))` is three, in the order they run, a
  chain one per call, two statements of a line two. A call is stood on in the frame that wrote
  it, about to be made, so over passes it whole, the block handed to it with it, and into enters
  it: its own code where its path is shown, else the block's. An operator is no call anyone
  wrote, so no stand. A statement stands on the first call it wrote, which is no second stand.
  Which words a stand is of, the build says (docs/arch/codegen.md, "Recording"); a `Site` carries
  them (`words`), and the editor marks them over the line's mark, every line of a call's block,
  the line marked being the one they begin on. That line is the one a place says everywhere: a
  frame's site, and so a stop's, is at where its words begin (`standingAt`), whatever line its
  statement began on; a statement's step alone keeps its own place, which a line's values and a
  breakpoint are placed by.
- **One rule says whether two stands are the same spot** (`isSameSpot`, `history/steps/spots.ts`), and beside it
  which lines a wait may be on (`isOnLinesOf`): nothing else compares lines. What a call's block
  wrote is among the call's words and a place of its own all the same, whoever runs it. A breakpoint stays a line's, and stops at its first stand.
- **A stop says its words too,** said once, where the session makes a moment
  (`session/record/named.ts` `frameSite`): a frame stands on the last stand it began, and a wait
  or an end, which say their own place, take the words of the frame they are in (`onWordsOf`). A
  page reads `Moment.site` and a frame's `site` as they are, the present and looking back alike.
- **One rule of where a step lands** (`src/playground/history/steps/stepping.ts`), over the record's
  calls and lines: over, back and out go by the frame stood in and its callers, into by the first
  line begun under it. A block of a path shown that code of a hidden one calls is entered by into,
  and left for the shown line that called the hidden code. Out lands on the line that made the
  call, the call's work done. A frame that ended
  before the one it called waits for nothing, as the block that begins a context: out goes past
  it, and out of a context's own function is not offered (`FrameShown.isWaitedFor`).
- **What already ran answers at once,** nothing passing (`session/run/stepping/places-stepped.ts`). Where
  the record ends, the pace plays until the same rule finds its place, then pauses there
  (`Pacing.stepUntil`): held answers and due timers pass in order, others running meanwhile, and
  the clock goes to the next timer. Decided in the session, never by a page letting one thing
  through after another.
- **A step is the person's own act:** an answer some other context waits for doesn't hold it
  back, as it holds the clock while playing. It stops short (`short`) where what it steps waits
  for the person (`src/playground/history/person-awaited.ts`): by itself, where nothing else it waits
  for can come; through the contexts it awaits, at any call open for the person, even beside a
  timer, or a context reminded for ever would run the clock on for ever. The page names that call.
  It stops short too where nothing is left to
  let through, or as the person does something else to the pace, a pause among it.
- **A track is stepped as one** (`session/run/stepping/places-stepped.ts`): a context's lines and its
  jobs' are walked in the order they ran, from the stream of the place stood on. Over, out and
  back run whole a job delegated beneath the line stood on; only into enters it. Over and out
  enter no job at all: a line awaiting the future of a job delegated lines before is gone over to
  the next line of the one stepping, and back, which is where a step over comes from, enters
  none either: what returned is the step back into's to enter. From a job's end a step goes to
  its context's next place, a line woken among them, as a call returns to its line; a step
  into, to another job's line where one ran first. A
  start has none of the lines of the jobs it serves.
- **Into enters what its stand begins** (`session/run/stepping/places-stepped.ts`): a stand that begins or
  awaits a context or a job which had not begun by the place stood at is entered at that one's
  first stand, the page selecting it, however many lines of the one stepping ran before it
  began. So `runtime.once("k") f()` and `runtime.delegate f()` are entered, with a block or
  without, awaited or kept for later, each turn of a loop into its own, as is the `await` of one
  still to begin. What a stand begins is what the run says: the record tells what the future of
  each call made under it is of (The record, `of`), a `delegate`'s of its job as a `once`'s of
  its context; what it awaits is what its stream stopped on there. Never read off the futures a
  stand holds: a line that hands one on (an array pushed to, a loop over them) begins nothing.
  Its own call's code,
  where shown, is entered first. One begun before is passed, as over and out pass all. One not
  begun is waited for while the run goes on, and given up for the stepper's next line where it
  ran no stand shown or nothing is left to let it begin.
- **One answer, "is this path shown", decides what a step enters and what the timeline draws**
  (`PathsShown`, `src/playground/protocol/seen/paths-shown.ts`): the paths a person ticked, as prefixes
  of module paths, the nearest said deciding, and at first the program's own (`/pkg`) alone. The
  page keeps it (the browser, as the zoom) and sends it with `stepTo`, `places` and `variables`;
  the session holds none. It is one answer per step, by the step's own path, wherever it runs. The stands of a hidden
  path are no places (`standsShown`, history/steps/stands.ts): stood in one, by a breakpoint, every step
  goes to the next line shown and back to the one before. Nor is a hidden path stood on where a
  stream stopped inside one: a wait, a return or a failure there stands on the shown line that
  called it, and is no place where none did, a job a library delegates returning inside it
  (`linesStoppedOn`, history/steps/stops.ts, the one rule: `places`, where a step ends and the line the page shows, looking back or at the present, all
  go by it). Each moment says the modules its
  stream began a line of (`ranIn`, heard as the record is and kept with the moment, so it needs
  no later question and outlives the steps a record drops). On the timeline a context or job has
  a row or a lane where its function is shown or it began a line shown (the person's block run
  by a library's job), and a stretch that began no line shown and awaited in a hidden path no
  column, whoever's row it is on; how a row ended is always drawn. The line of a row runs on
  over a wait inside hidden code and over one for only what has no row, and a wait in a hidden
  path is no place to look at (`rowsShown`, `playground/frame/timeline/model/rows-shown.ts`, the
  one place that says what is drawn). What is selected is drawn whatever its path. The tree a person ticks is of the modules the build
  read, their roots as the compiler names them (`path-tree.ts`, `frame/timeline/filter/`), never
  a list of the page's. Whose code a path is (`isOfLibrary`) still decides what is not a matter
  of seeing: how much of a stream is kept, where a breakpoint stops, a library's words.
- **Every place a step can stand on is one place of the run** (`placesOf`,
  `src/playground/history/places.ts`), which the page asks for as the run goes on (`places`) and
  drags its line over: held to the steps by a test that explores each from each.
- **No two places one after another show the same** (the human's ruling): line and words, lane,
  stack and values, what is awaited. A place that would is not made; no button skips one. A
  stream's stop, its save, and the steps it stood at the stop from are one place (`stoodAtStop`,
  the one rule, for `placesOf` and for where a step lands): the last stand begun on the stop's
  lines, and, where the stream returned, the return of that stand's last call. What was
  answered to a stream that then returned on the same line with no place between is that
  return's place, so a job that is one call left to a host has one place for its answer and
  its return. An answer followed by the same line awaiting another stays two places. Held by a
  property over the examples and the ORM shop (`movesShowingNothing`): every move, by a button
  or the timeline's arrows, changes what is shown, but a step over a function's last call,
  which ran lines between, and that step undone.
- **Step back undoes the step forward** (`playground/view/pace/controls/steps-taken.ts`): the
  page keeps where each step over, into or out began, and goes back there, that context selected,
  one step after another, while it stands where its steps left it. Two ways lead to one place, so
  no rule of the record can say where a step came from. Held by a property over random programs
  and the examples' runs: a walk of steps, then as many back, passes the same places in reverse.
- **From a place no step came to** (clicked, dragged or played to) **back is the session's: where
  a step over comes from,** found by the step itself, never by a rule of its own: of the places
  before, in the stream stood in alone, the nearest from which a step over
  comes here, where its stand began (`PlacesStepped`, a bounded look back, it being nearly
  always the place before). Where no step over comes (a function's or a job's first line, a
  place past its stand), it is the stand before in the frame stood in or its caller's; from a
  stop past its stand, that stand about to run, which a step over from runs to the stop; from
  where a call returned to its stand, back from where that stand began, never the words it
  left, but where nothing is before that stand (the first line of a start), which it then is;
  and from the first of a job or a context the stand that began it, in the lane that did.
  Nothing is before the first place of a start, where the page has both steps back off, knowing
  it by the places it holds. Held by a property: back from any place over comes to, then over,
  is the place again, with the program's own code shown and with every path.
- **Step back into is the last place inside what returned** to the place stood on (`stepTo`,
  way `backInto`): to the stand stood on, where the place is past its beginning, or to the
  stand before it of the same frame, the line its function ran before. What returned to a stand
  is the call its frame waited for that ended since it began, whenever that was begun (never one
  deeper), and each job and context it began or awaited that had ended by the place stood on:
  one that runs on has returned nothing. Of them the place the run came to last, in the lane
  that ran it: a lane's last place by the one rule of places, its return, not its last stand.
  The page looks at that place itself: only a step forward comes to the present, which a lane
  that ended has its last place as. Where nothing returned, as at a function's first line, the session answers no
  place and the page takes its step back, undoing a step as any. Held by properties over random
  programs and the examples' runs: a step out of where it stands is the line stood on or the
  one before; a lane stood in had ended; and a step out, then back into, then out is the same
  place.
- **The page stands where the answer says** (`playground/view/pace/controls/stepping.ts`),
  that context selected. A step stopped short leaves it at the present, saying why in a note over the
  page, which moves nothing under it and is gone once the page is of another place, run or build.
- `step`, exactly one thing let through, is a press on a held mark.

## Breakpoints

A line the run stops at. The session holds them (`session/breakpoints/breakpoints.ts`) and decides a hit
(`session/breakpoints/hits.ts`), so every page and both shells agree; a page draws them in the margin of the
code and lists them in the Debugger.

- **They outlive a run:** a clean start, a stop and a new build keep them. A web page keeps them with
  the code across a reload; `ista dev`'s session outlives its page.
- **A line is of the text of the build in use.** As another build is taken each goes where its line went, by
  the lines the two texts share (`build/lines-moved.ts`): the page's editor and the person's own move
  them alike. A page shows code of another text (an editor's typed since, a project's file while no
  build of it works, one no build has had yet), so every margin draws and sets one through the same reading, from the build's
  text (`built`) to the one shown. A press builds nothing: on text that went on from the build it
  lands on the nearest line the build has.
- **It stands on a line a stand begins on,** a statement or the words of one, as a call written on
  a line under its statement's; the next that is where it was set on another, and is that line's
  first stand, once: a block written on the line, run for each item, is no stop, and a
  statement's line and its first call's, both set, are one. Where none follows it stands on
  nothing, kept and drawn so.
- **A run stops after the stretch the hit is in.** Code between two awaits runs whole before anything
  is heard of it (The record), so nothing more passes and the page stands at the line, every panel of
  that place; what follows the line in its stretch has run, its calls made. A hit in a run's last
  stretch is stood at though the run is over.
- **A stretch longer than its record keeps is looked through within its end alone** (a run of
  steps with no await): an earlier line stopped at is passed, and the Debugger says one may
  have been.
- **Each time the line begins is a hit,** every pass of a loop. The page stands at the first; Play
  (`play { from }`) goes on to the next hit after the place looked at, in what already ran first,
  then by running. A step stops at a hit on its way, To the end at none.
- **Stopped is a pace of its own** (`session/pacing/index.ts`), read once as the runner goes quiet and
  left by whatever passes next. It is no pause of the person's: the next clean start plays.

Rejected: stopping inside a stretch, which would hold the program's one thread, and with it the page's
answers to the runner, at every line. Rejected: a page deciding a hit, which two pages would each do.

## The record

`session/record/` keeps what a recording build's runs told, statement by statement: each statement
with the values it changed, each call (one its caller's code wrote, with where: `at`) and return, in every `.ista` file alike: the person's, a
library's, the std's. Whose a file is, its path says (`isOfLibrary`,
`foundation/language/names/code-owner.ts`: `/pkg` is the person's), where it matters and nowhere
in the record: which lines a step stands on, and which window a step is kept in. A function
written in TypeScript has no lines, so a step goes over it. What nobody in the program called, the
std's scheduling, is left out. A
build that does not record emits code that names no recorder; what every build carries for a host
that watches is `written` on the entries somebody wrote, and two calls the std makes per delegated
job, by which a job's context learns its parent.

- **A stream per start, per context and per attempt of a job** (`streamOf`), in two windows: the last steps of the
  person's frames (10,000) and of every library's, the std's among them (100,000, which holds the ORM example's shop
  whole, 53,372 steps in `main`, nearly all of them theirs; a test's seams say one size for both), so a library's loop never pushes out the lines the person
  wrote. A step is numbered in the order told and keeps its number for the stream's life, so the
  numbers kept have holes where steps were dropped, between them as before them; a stream says
  from which number every step of the person's is kept (`authorsFrom`), and of the others'
  (`othersFrom`), which tells a step dropped from one not recorded yet. The stack at the step a
  moment stands on is kept with the stream (`StatementRecord.momentAt`, the last of them), so a
  place looked back at gives its stack and values whatever was dropped around it. What a dropped
  step did stays with the step kept before it, or with the state of the calls before them all: the
  stack at any step kept is found by applying those up to it, on from the step last asked, the
  present stack and variables are kept whatever is dropped, and all of it outlives the run's end.
- **A stack is whole down to what was started, at every step.** A caller ends before what it
  called wherever it gave a future on without awaiting it, and where a run is stopped, each call
  by itself. So a frame whose caller ended hangs under the nearest caller still running
  (`record/calls-held.ts`), and the recorder tells a call told late under one alike: no step
  stands on a library's frame alone.
- **A statement says when it was over** (`RecordedStep.over`): it is read with all it wrote, also
  what it wrote many steps later (`const id = await …`, once answered), and the step that ended
  it, its frame's next statement or end. A page shows what it wrote from there on, and infers
  nothing. A `select`'s case that binds is a statement of its own, so what it binds is beside the
  arm taken.
- **A log's fields are read off the record** where it holds them (`session/record/log-fields.ts`):
  the inputs of the outermost call of `/std/log` still running as the line was written, the one
  the program wrote. `log.write` takes JSON, where a `Decimal` and a time are texts. The JSON is
  what was logged, a type writing its own as it likes (`toJson`), so Logs writes the JSON, and
  takes of the record (`log.recorded`) only what a text of it is: a `Decimal` or a time whose own
  JSON is that text, written as Variables writes one.
- **Numbers become names only as a page reads** (`steps`, `variables`), by what the build kept
  beside its module (`build/record-names.ts`): a type by the name its author wrote, a struct's
  fields in the order declared (`compiler/program/declared-fields.ts`, the interface's too), a
  union of types as its member or `none`, a `Decimal` by its digits, a `Time` by its milliseconds. So a page reads no key for
  what it says, and a value read from the record and from its JSON is written the same. A value is cut past a size and says so; a context, a call or a timer is a
  reference, shown as it stood at the place looked at.
- **Tied by identity:** a future of an external call names the session's call by the run and the
  future's id, which `called` and a wait on it both carry; a wait names the frame it stands in,
  never a step, which leaves the window while the wait stands. The one tie made by searching is a
  wait on a delegated job, which takes the last open call that job's live code made; the future
  of one held in a variable takes the last call it made, ended or not, so it says `answered`.
- **A library call's future is of what the call comes to await,** read off who awaits whom
  (`Recorder.awaits`), never off whose code began it: a loop serving several callers is begun
  under the first of them. A plain call that makes a future and gives it on (`time.delay`) is
  told as it makes it (`made`), and a `delegate` as it delegates, of its job, at the call its
  author wrote (`delegated`): so a line says what it began, which a step into enters.
- **A run cannot outrun its session:** the runner tells a stream at a bounded rate and size, and
  one that told more than is kept meanwhile as it stands, whole (`runner/told-record.ts`), since an
  endless loop never hears its session and a flood starved its stop.
- A stretch that failed and runs again from its last save is recorded once (`restored`).
- **Looking back is the page's, never a state of the session:** one position for the whole page,
  a moment and a step of its stretch, or the present, held by its view (`Viewed.position`,
  `page/view.ts`; what it looks at, `playground/view/history/position.ts`). A stretch
  (what set a stream going, its stop, its commit) is derived from the moments once
  (`src/playground/history/stretches.ts`), for the session's steps, the timeline and the debugger.
  Looking back pauses, and Play looks at the present. The last moment is the present: nothing ran
  since, so the page never says it replays there (`src/playground/history/looking.ts`).
- **The whole page is of the place looked at,** by one derivation (`runThere`,
  `page/held/run-there.ts`), never a panel's own filter. The session holds no place, so each log,
  each call asked and ended and each state a stand-in published says where it happened (`Where`:
  before which moment, and at which step of the stream whose code did it), and the page reads off
  what it holds how the logs, calls, starts, contexts, timers, clock and stand-ins stood there.
  How a start or a context stood is the session's telling too: each moment says how it left its
  stream (`stood`), so a standing has one derivation, the session's. A context's logs are told at its commit, so the runtime says where its record stood as each was
  written. A panel's session reads it, a plug-in's too; the moments are of no place.
- **The selection is derived from the position:** wherever the place looked at moves, its context is
  the one selected, for every panel. Another selected by hand is read as it stood there, never
  moves the position, and holds until the place next moves. At the present the last one selected by
  hand stands, so looking back leaves nothing selected behind it; paused with none ever selected,
  the context that ran last is, since a step goes from somebody's line.
- **A moment stands on the line its site names,** the line that really ran, a library's too: a
  stream stops some steps after it, its calls returned and what they ran recorded after it, so
  its stack and values are read where that line began.
- **The timeline's line is moved over every context's places** (`playground/frame/timeline/seek.ts`),
  dragged by its handle or by the keys of a slider, running nothing. One layout
  (`playground/frame/timeline/model/columns.ts`) says where a place is drawn and which one a drag finds, at
  the scale the page's slider sets (`playground/frame/timeline/model/scale.ts`, the width a column has by itself its middle; the
  browser keeps it, `useKept`, as it keeps the page's division), the ruler writing only the times
  that clear each other (`labelsPlaced`), so
  the line stands where the drag left it: a stretch's places lie evenly in its column, 10 px apart up
  to 640 px; one with more places than that gives a drag one a pixel, and the keys reach the rest. By
  their steps they lay on top of each other, a library running thousands between two of the person's
  lines. The keys and a drag alike come to every place drawn, none of them a stop
  in a path not shown. The right end is always the present, whether or not what runs there has stopped
  anywhere yet. While it is dragged the drag alone scrolls the tracks (`dragging.ts`).
- **A place looked at is as its line begins:** what the line writes is there from the next one on, in
  the variables as in the logs (`StreamSteps.stackAt`).
- **The page reads a stream's record whole and once** for as long as it stands so
  (`playground/view/history/steps-read.ts`): each place of a drag asking its own took a third of its time.
- **A question to the record is asked once a view** (`playground/view/history/asked-once.ts`), and what
  is selected has one stack at a place, for the debugger and for the timeline's step out
  (`playground/view/history/stack-there.ts`): one press of a step asks each thing once.
- **The code's marks are the same object while nothing they are read off changed** (`code-looked.ts`):
  the view shares every part an event left alone, so an editor draws them again only as they change.
- **The code follows the line stood on, read once for every shell**
  (`playground/frame/code/code-looked.ts`): looking back, the place's line, the lines its stream ran
  before with what each wrote, every other line dimmed; at the present, where what is selected
  waits or failed, or whoever stopped last (`standingLine`). The page's editor and the files read
  only draw it by the same classes, and either opens the line's file in the preview tab
  (`playground/editor/marks/code-followed.ts`). A link's line has a mark of its own, held
  by the view until the page or the line stood on moves; a program that plays takes nobody from
  the code they type at.

## Parts

- `build/`: a workspace's program built into a bare module, which imports nothing, with its
  interface. What stops a build is told as diagnostics.
- `protocol/`: what the three say to each other, beneath all of them: it imports neither
  `history/`, `session/` nor `page/` (lint: `playground-protocol-reaches-up`). Types, but for how
  a command's answer is read and a refusal written, and what both sides agree on.
- `record/`: the ring a stream's record is kept in, on both sides of the runner's channel
  (`StreamSteps`); its state crosses that channel by structured clone, never as JSON.
- `history/`: what a run's moments and lines tell of it, with no session: its stretches, the line a
  place stands on, where a step lands, where a page looks. The session steps by it, the page draws
  by it.
- `session/`: `Session` routes; each part keeps its own record and tells its own events: the
  builds, what is kept of a run (`run/`), the record, the pace and the clock, the event log, the
  link to the runner. The run itself is one value: none with its loaded runner, live, or ended
  with how.
- `runner/`: `runner(channel)` is the same in a thread and a worker. It reads each host module's
  `playground` export, connects the stand-ins, watches the externs and drives the paced run.
  `thread-runner.ts` is its Node host; a page's worker is `playground/web/runner-host.ts`, which
  gives `runner` the import of its bundle's host modules (`ModuleImport`). `stand-ins/` is what a
  host half is given: the contract, each stand-in's base, and the hearing and latest-only
  publishing a base and a test's recording base share. A thread's runner has a folder for its
  stand-ins' files (`Base.scratch`), inside one its shell names and removes: `ista dev`'s as it
  exits (`cli/commands/dev/scratch.ts`).
- `page/`: the `Transport`s, `viewOf`, and `panelSessionOf`, the `session` a panel gets.
  `local/local-addresses.ts` is the one home of `ista dev`'s addresses and of a panel's key;
  `page-outputs.ts` names what the page's build tells `ista dev`.
- `testing/`: a plug-in's test doubles, fixtures of the record's answers, and the repo's fixture
  project (`testing/fixture/`): a program and a mail host with two panels.

The page itself is the `playground/` workspace (`playground/README.md`): the frame, its own panels
and the kit, over `viewOf` and nothing else of a run, and the web shell (`playground/web/`: the
session in a worker beside the language server, Monaco, `createPlayground`). It ships built, under
`dist/playground-page/`, the kit also as `@istalang/ista/playground/kit`.

## `ista dev`

`src/cli/commands/dev/` is the local shell: the session in the CLI's process on a thread runner,
behind a server on `127.0.0.1`.

- **Builds** (`project/project-builds.ts`) come from the language service's workspace over the disk, the
  entry and its manifest asked again each time. A host module's own edit shows at the next clean
  start.
- **One loop for whatever moved** (`dev-playground.ts`): folders are watched, never files; after a
  short settle the session is told how the program's texts now stand, with nothing built, and each
  bundled panel a file of which moved is told changed (`panel`), which loads it again whole. A
  build is the page's to ask for; a panel is no part of one, so its reload stays automatic.
- **Panels and the page's stylesheet** (`panels.ts`): `docs/arch/playground-plugins.md`. The
  editor's stylesheet is a file of the built page, served as built.
- **Trust is `ista run`'s:** only the listed host modules are loaded, in the runner's thread.
- **Who is answered** (`admission/guard.ts`, `admission/token.ts`): the token is the first part of every address, made
  once per project and kept in `~/.ista/dev/` for the user alone; the `Host` must be the server's
  own, and a foreign `Origin` or fetch site is refused. No CORS header is sent and nothing is
  cached. The port is fixed (4780) unless `--port`, so an open page finds a restarted `ista dev`,
  which answers as another session: the page starts over.
- **The stream** is lines of JSON read by `fetch`; the page's transport reconnects from its last
  id by itself and holds no stream while hidden, so many tabs do not starve each other.

## Editing

One editor in both shells (`playground/editor/`); a file's origin decides whether it is edited
(a library's and the std's never are), never the shell. What differs is the shell's to give.

- **`ista dev` lists and writes the project's own files** (`project/project-edits.ts`, the `files` and
  `save` commands): a file is written only by the path the server listed it under, never one a
  page composes; refused where it was never listed, where its real path (links followed) leaves
  the project's folder, and where the disk's text is another than the one the page read (`of`, a
  digest). The listed set only grows while the server lives, so a file whose import was taken
  away is still saved.
- **The disk is the truth** (`playground/local/disk-edits.ts`). Unsaved is derived: a file whose
  text on the page differs from the disk's text it is an edit of, as the editor's document holds
  that text (it reads a line's end and a byte order mark its own way), never the raw one. An
  unedited file takes the disk's text; an edited one keeps the page's and the page asks which
  stands. Leaving the page asks first while a file is unsaved.
- **One telling that the disk moved** (the `disk` event, `Session.changed`): told where a text of
  the program or a file a page may edit stands otherwise than at the last look, a file no module
  imports any more among them. The page lists the files again at it, and the pages' language
  servers are told at the same moment, never while all stand. A `build` event speaks of the
  program alone.
- **Save is one frame command** (Mod+S, `frame.tsx`), each shell giving its doing: written to the
  disk, or, in a web page, kept as every edit already is. It builds nothing.
- **The language server of `ista dev`'s page** (`language-served.ts`) is `ista lsp`'s, in the
  CLI's process: one a connection, on a workspace of its own. Its messages cross HTTP as the
  session's do (`page/local/local-addresses.ts`, `language`): a stream of lines down, posts up. The server
  keeps nothing of a connection that ended, so the page's link (`page/local/language-link.ts`) says
  again its `initialize` and each open document, with the page's text, to the next one.
  Rejected: the server in a page's worker (it would mirror the disk, and be wrong of a file not
  yet read); a stream held while the page is hidden (a browser's six connections); a WebSocket
  (a dependency for what the stream already does).
- **The page bundles the editor without Monaco's languages** (`playground/build/editor-alone.ts`).

## Where a change goes

- A new fact for the page: an event kind in `protocol/page-events.ts`, told by the part that
  owns it, folded in `page/held/projection.ts`, keyed in `session/event-log.ts` if it stands.
- A new thing a person does: a command in `Commands`, done in `Session`'s table.
- A new thing a host half does: `Base` (`runner/stand-ins/stand-in.ts`), told through the runner's
  protocol.
