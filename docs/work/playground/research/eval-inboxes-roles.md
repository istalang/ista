---
description: evaluation of the playground's axis E (inboxes, roles, identity; ideas E1–E5) against the code — how human tasks work today, what each idea costs, what is missing, the open questions; read before choosing how the playground shows and answers human tasks
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, inbox, roles, identity, human-tasks]
---

# Axis E: inboxes, roles, identity

Marks: **[code]** read in the source, **[ran]** probed, **[inferred]** reasoned, not run.
Probe files: `/private/tmp/claude-501/s/303734207638/scratchpad/eval-E/` (`leave.json`, the interface of `ista/leave`).

## 0. What decides most

1. **Three mechanisms claim "work waiting for a person", and none is the others.** **[code]**
   - Spec §20.1–20.2: queues the host provides, one per role (`reviewQueue(role).sendRevertible(…)`), a verdict
     queue per case; "the task-list UI shows the reviews waiting in `reviewQueue(role)`". Implemented nowhere but
     `FakeQueue` in `/std/testing`.
   - hosted-app: a task is a **view instance moved to one person's browsers** (`ask` in
     `examples/hosted-app/ista/appkit/inbox/inbox.ista`).
   - `/std/inbox` `Inbox<T>`: a queue inside one instance, not sendable, with no name a host sees.
   Picking the playground's inbox means picking which of these is the one way. This is the axis's real decision.
2. **A hosted-app task isn't a pending external call.** Every contract extern is a synchronous `extern fn`
   (`async: false` for all 18 in the probe **[ran]**). The wait itself is `shown.next()`, an `Inbox.receive()` inside
   the asking instance. So B1's pending-await list, as it works today, shows a leave request only its reminder
   timer. E1 "the inbox is a filter of the pending-await list" is false for hosted-app until tasks change shape.
3. **The role is lost twice.** `ask` expands `AnyOf(role)` with `membersOf(role)` at the moment of asking, then
   `runAt(person, Listing{title, place})` gives the host a person and a title only (`contract/mailbox.ista`,
   `host/executor/messages.ts` `MovedView`). And the app's role enum isn't in the build's interface at all: every
   role-typed extern parameter is the type parameter `R`, schema `{}`; `/pkg/roles.Role` is absent from
   `types` **[ran]**. Roles reach a host only at run time, through `addRole`.
4. **The answer's type is lost too.** A view's response crosses as `Up.Did(value: Json)` (`appkit/views/wire.ista`);
   the event type `E` of `View<P, E>` is known only to the Ista code that decodes it (`Shown.next`). A page can't
   derive an answer form for a hosted-app task; it can only run the task's view.
5. **Identity is already clean.** The host checks one thing: a message comes from a live view of the session's
   person, to that view's parent (`host/server/server.ts`). Authority is Ista code calling `holds`. Seats are
   already separate: one executor and one `localStorage` space per person (`platform/web/connect.ts`).

## 1. Today, verified

### 1.1 hosted-app: tasks, roles, members

| Thing | How it is today | Where |
| --- | --- | --- |
| Role | the app's own enum, `enum Role { Employees, Approvers, Hr }`; crosses as `{_type}` | `ista/leave/roles.ista`, `platform/slots/registry.ts` |
| Role's title | `App.roles: Map<R, String>`, sent by `addRole(role, title)` when `init` runs | `appkit/app/app.ista`, `contract/app.ista` |
| Members | three TypeScript objects, roles by app name | `platform/installation/installation.ts` |
| Session | header `x-person`; the page's person picker is the sign-in | same, `platform/web/shell/shell.tsx` |
| Authority | `holds(person, role)` called by app code; `Page.who`, `Service.who` only filter listings | `contract/people.ista`, `platform/slots/slots.ts` |
| Task | `ask(to, title, view, props, due, remind, serves) -> Acted<E>` | `appkit/inbox/inbox.ista` |
| Audience | `enum Audience<R> { Member(id), AnyOf(role) }`, appkit's, not the contract's | same |
| Listing | `Listing{title, place}`, `Place = Here \| Page(name) \| Todo(due) \| Following` | `contract/mailbox.ista` |
| Server's record | `MovedView{name, app, parent, person, listing}` in memory | `host/executor/messages.ts`, `host/server/people.ts` |
| Answer | the view sends `Up.Did(value)` to its parent; the parent records `by: child->person` | `appkit/views/parent.ista` |
| First answer wins | `Shown` released on return, which `retire`s the other people's views | `appkit/views/show.ista` |
| Reminder | a `select` of `shown.next()` against `time.at(due)`, then `notify` each | `appkit/inbox/inbox.ista` |

- What a page can list today: **one person's** views (`GET /messages`, server-sent events; `viewsOf(person)`).
  Nothing lists by role, by app or by asking process.
- What a task's row could show without running its view: title, place, due, person, app, the asking instance's
  name (`parent`). Not the role, not the props (they go to the view on `Opened`), not the answer type.
- A person given the role later sees nothing already asked (`messaging-design.md` §11: removed on purpose, "for
  the human to veto").
- An answer can be forged by a host without a browser: `executor.send({to: parent, from: viewName, body:
  {_type: 'Did', value}})`. The parent takes `by` from its own registry, so the forged answer is still that view's
  person's. To answer as someone else, the page must use that person's view.

### 1.2 What the std offers

| Unit | What it is | Host-visible |
| --- | --- | --- |
| `Inbox<T>` (`src/stdlib/inbox/inbox.ista`) | FIFO over a `Slot`, `send`, `sendRevertible`, `receive`, `pending()`; one instance only | no name; contents sit in the snapshot as ordinary objects |
| `rpc.Method<P, R>` | request and reply between executions of one instance, over an inbox | no |
| `fanout.Bus<M>` | every subscriber reads every message, one instance | no |
| `runtime.delegate(job)` | runs `live` code after the commit; result as JSON; dropped future cancels the job; waits at waypoint `job` | yes: the live extern the job calls is a `HostCall` with a resolver |
| contexts | an instance addressed by key; `ista const` is one value per context; a host calls a start into one (`Host.call`) | by name; a call commits |
| `extern sendable struct Queue<T>` (spec §17.2) | a queue the host owns, shared by every instance | wholly: it is the host's data |
| `Revertible<T>` / `Revertible.holding` | one holder type for every queue's take-back, the host's included | the host learns of the release (disposable host type) |

- Nothing in the std means "a person", "a role" or "a task". `log` is the precedent for a std module whose
  output a host receives through its own seam (`HostReport.logs`); `runtime.hostStore()` for a std extern a host
  supplies.
- Host externs of the std can't be bound through `externs` (`reservedName`), so a std task module needs a seam
  of its own in `HostOptions`.

### 1.3 What a host sees of a waiting instance

- `Host.where(name)`: `state` (`waiting` with the earliest timer `until` and the instances `watching`) and
  `waitingAt: [{waypoint, location}]` per parked execution (`src/runtime/host/entries/standing.ts`). For a leave
  request: waypoint `approval` at `/pkg/request/process`, beside appkit's and the std's own waits.
- `store.instances()`: names. `HostCall{instance, program, effect, resolver}` at each extern call
  (`src/runtime/host/boundary/host-natives.ts`); `effect` is none in live code, so a job's extern call has no
  stable key from the runtime.
- Logs at commit. Nothing else: no arguments of the awaited call, no inbox contents, no locals, without decoding
  the snapshot (internal format, no public decoder).

So "what is this instance waiting for, from whom" is never the runtime's to answer today; it is whatever the
task's own extern call told the host.

## 2. The ideas

### E1 Inbox as a filter

"A task is a pending await carrying its audience; a role's inbox is the pending list filtered." True only once
the task is one host-visible thing that carries its audience. Two ways to get there:

**E1a Keep the audience in the listing (hosted-app as it stands).**

- Change: `Listing` gains the audience, as the contract's own type. `Audience` moves from appkit to
  `contract/people.ista` (it was moved out; this reverses that), `ask` passes it, `show.ista` writes it, the server
  keeps it in `MovedView.listing`. Files: `contract/mailbox.ista`, `contract/people.ista`,
  `appkit/inbox/inbox.ista`, `appkit/views/show.ista`, `platform/web/places.ts`. No language change.

  ```ista
  struct Listing { title: String, place: Place, asked: Json? = none }   # the Audience as written, R erased
  ```

- A role's inbox is then the moved views grouped by `(parent, asked)`: one task shown as N per-person copies.
- Size **S**. Risk: the grouping key is reconstructed (a task has no identity of its own, only its copies), which
  is "consumers reconstruct how it got there". Late joiners still see nothing.

**E1b The task is one delegated job (works today, no language change).** **[inferred from §14, runtime.ista]**

- `ask` becomes `await runtime.delegate post(task)` where `post` is an `extern live async fn`. The host gets a
  `HostCall` with the task as arguments and a resolver: exactly a B1 row. Filtering rows by the audience argument
  is the inbox.
- Free with it: cancel on drop (a `select` losing to a deadline withdraws the task through `onCancel`); the
  waypoint `job`; replay after a crash (the job runs again, so the task must carry a key the host dedupes by:
  `runtime.id()` plus the caller's own number, since `effect` is none in live code).
- Size **S** for the mechanism; it is E2's implementation. Risk: one line of user code shows as three things (a
  parked wait, the job loop, the extern call); the page must join them (runtime-control §4).

### E2 Standard human-task module

One vocabulary every host and the playground know. Proposed shape:

```ista
from '/std/tasks' import ask, Audience

enum Role { Approvers, Hr }
struct Approval { requester: String, days: Int }
enum Verdict { Approve(comment: String), Reject(comment: String) }

ista async fn decide(requester: String, days: Int) -> Verdict:
  const answered = await ask<Verdict>(
    to: Audience.AnyOf(Role.Approvers)
    title: `Leave for ${requester}, ${days} days`
    about: Approval{requester, days}
  )
  answered.value      # answered.by, answered.at beside it
```

- The module: `Audience<R>`, `Task`, `Answered<T>{by, at, value}`, `ask` over `runtime.delegate`, one host
  extern. Reminders and due dates stay Ista (`select` with `time.at`), as appkit's `_reminding` is.
- **The form's type is the blocker.** A generic extern is listed once in the interface with schema `{}` for `R`
  and `T` **[ran]**, and Ista has no schema reflection. Three ways:
  1. *Toolchain:* the interface lists each closed instance of a generic extern with its schemas
     (`externs[].instances[{typeArguments, parameters, result}]`). Spec §17.3 (`--interface`),
     `src/compiler` interface description, lowering already closes instances **[inferred]**. Also gives a host
     the role enum's variants. Size M. Helps every generic extern (`holds`, `membersOf`, tables).
  2. *Task kinds as constants* (E11 below): the kind is declared once, exported, and carries both types.
  3. *None:* the page shows raw JSON, or the task brings its own view (E6).
- **Std or package.** Std: fixed keys, a `HostOptions` seam (`tasks`), spec §19.2 gains a module, every host must
  answer or refuse it; size **M–L**. Package: no toolchain change, size **S–M**, but an extern's key includes the
  mount the app chose (`/lib/contract/…` works only because "every app mounts the contract there"), so
  "every host recognizes it" becomes a naming convention.
- For hosted-app: appkit's `ask` would reduce to it, with the view as an optional part of the task (E6);
  `Audience` and `Remind` leave appkit.
- Risk: freezing a human-task model (first answer wins, no claim, no reassign) into the std of an unreleased
  language before a platform has used it.

### E3 Host-visible inboxes (`Inbox<T>` gets an identity)

- What it would take: a name for an inbox (top-level `ista const` only), the interface listing them with their
  message schema, a host call to peek and post without a start, a rule for which context's inbox is meant. Spec
  §15.3, §17.3; `src/stdlib/inbox`, `src/runtime/host/entries/`, the interface. Size **L**.
- It duplicates what the spec already rules: "Queues that outlive every instance aren't part of the language:
  the host provides its own through extern declarations" (§15.3). A host-owned `Queue<T>` is host-visible by
  construction, at no language cost (see E7).
- It also punishes the std: `Inbox` is plain Ista over `Slot` today; an identity makes it a runtime concept.
- What is worth keeping of it is a **debug view**, not a task model: "this instance's inboxes and what waits in
  them", read from the snapshot. That is axis B's snapshot decoder (B2), not E.
- Posting from a host exists already: a start that sends into a context's inbox (`contract/mailbox.ista`
  `deliver` is exactly this).

### E4 Identity model

| Part | Needs | Size |
| --- | --- | --- |
| Mock identity per answer | the answer carries `by`; a list of people to choose from | S |
| Real seats | one session per person; hosted-app has it (`connectPerson(options, person)`), several can live in one page | S for hosted-app, M as a general panel |
| "Why is this visible" | the audience kept with the task (E1), the membership source, and the `holds` / `membersOf` calls recorded | S after E1 |

- **Where people come from** is the open part. Today: a TypeScript array. Options: synthesized personas, one per
  role plus "holds nothing" (zero setup, needs E5); a fixture in Ista (`const people = […]`, exported); edited in
  the page and saved with the scenario (B7); the project's real host module (A2 only).
- **Authority can be watched, not just assumed.** `holds` and `membersOf` are host externs, so the playground
  host sees every check with its caller and arguments. "Hana opened Team leave: `holds(hana, Hr)` → true, asked at
  `/pkg/balances/team:12`" needs no change. This is the honest "why", since roles only filter listings.
- **Acting outside the audience** must be possible: the host checks identity only, so a developer needs to try
  "Sara answers the approvers' task" and see the app's own check refuse. With per-person views (today) there is
  no such view to press; with E1b/E2 the page can resolve as anyone.
- Risk: mock-per-answer and real seats are two ways to be someone. One model: a seat is the only identity; "answer
  as" opens (or reuses) that person's seat.

### E5 Roles declaration

| Variant | Today | Needs | Size |
| --- | --- | --- | --- |
| In the registration constant | `App.roles` exists, but `App` is built inside `init()` | the constant at top level, `--const`; requires C1; map-with-enum-keys export **not verified** | S |
| Annotated enum | refused: 5903 on a variant; an unmentioned type isn't in the interface | variant placement (`src/compiler/checker/rules/annotations/placements.ts`, spec §5.5), and the interface listing annotated types nothing mentions; requires C2 | M |
| Run-time discovery | works: `addRole` recorded by `registry.ts` | nothing; requires C5; roles unknown until `init` ran, stale while the code is broken | none |
| From `ask`'s type argument | not possible | E2's interface change (closed generic instances) gives the enum's schema, variants as `oneOf` of `_type` | with E2 |

- The titles ("HR" for `Hr`) are the only data beyond the variants. An annotated variant is the one place that
  keeps a role and its title together in the declaration; the map in `App.roles` mirrors the enum (a new variant
  compiles without a title).
- Cross-app roles: today a role is per app (`roles: { leave: ['Approvers'] }`). The playground runs one app, so it
  can ignore this; a studio with several installed apps can't.

## 3. Ideas to add

- **E6 The task is a view; the form is the fallback.** hosted-app's approval is drawn by the app (`approval`
  view, its own buttons, its own queries through `serves`). A role inbox that answers by a derived form would
  bypass the app's UI and its served calls. So: a task may carry a view (rendered through D4's drawing as the
  chosen seat) or only an answer type (derived form). N gets the form; P gets the real card. Requires D3/D4.
- **E7 Role queues owned by the host (spec §20.1 as the one way).** `ask` posts one task to the role's queue
  (`sendRevertible`), the host lists a role's queue, the answer returns through the case's own queue or a job.
  Host-visible by construction, late joiners see it (membership is read when the inbox is, not when asked),
  withdrawal is the `Revertible`. Needs no language change; needs the std or a package to ship the `Queue<T>`
  declarations §20.1 only sketches, and a playground host implementing them. Size M. It makes E3 unnecessary.
- **E8 Bind the role late.** Whatever the mechanism, keep the task under its audience and resolve members when
  listing. One task, not N copies; "first answer wins" needs no retiring; fixes the late joiner. In hosted-app:
  `runAt` takes the audience and the server moves the view to whoever opens it (`contract/mailbox.ista`,
  `host/executor/externs.ts`, `host/server/people.ts`). Size M. Conflicts with "a view's state is the browser's"
  when two members open the same task; today's per-person copies avoid that.
- **E9 Authority trace.** Record `holds` / `membersOf` calls per instance (see E4). Size S, no change to the app.
- **E10 Task kinds as declarations.**

  ```ista
  const approval = TaskKind<Approval, Verdict>{title: "Approve leave", to: Role.Approvers}
  # … await ask(approval, Approval{requester, days})
  ```

  Exported like any constant (C1/C3), so the interface has the audience and both schemas before anything runs:
  a catalog of "what can land in each role's inbox", a form per kind, sample tasks for a view gallery (D1/D2).
  Whether a constant's phantom type arguments reach the interface with their schemas is **not verified**. Size S–M.
- **E11 Task lifecycle beyond first-answer-wins** (claim, reassign, escalate, as task lists elsewhere have; prior
  art unverified). Not proposed; listed because E2 would freeze its absence.

## 4. Relations to other axes

| Idea | Requires | Enables / conflicts |
| --- | --- | --- |
| E1a | D3 or D4 to answer (the task is a view) | conflicts with B1 as the single list: tasks are a second list |
| E1b, E2 | B1, A3's "list pending, answer" | B7 (answers with `by` saved as a scenario), G4 (an agent answers tasks), B6 (due and reminders on the clock) |
| E3 | B2's snapshot decoder for the debug form | conflicts with spec §15.3; superseded by E7 |
| E4 seats | D3 | A1: both the "server" and each seat's executor run in the page; A2: seats are real sessions |
| E4 synthesized personas | E5 | F: a person may also be a row; keep them apart |
| E5 constant / annotation / run-time | C1 / C2 / C5 | C7: roles belong in the one manifest |
| E6 | D4, D5 | G1 tiers 1 and 2: form derived, or panel as data |
| E7 | a `Queue<T>` module, B1 for the receive side | makes the inbox a host panel with no discovery at all |
| E10 | C1 or C3 | D1/D2 previews, F-style derived forms |

## 5. Combinations worth considering

1. **Smallest, hosted-app only:** E1a + E5 run-time + E4 seats + E9. No language or std change, all in the
   example. The inbox is per app kit, so N gets nothing and "every host recognizes it" isn't met.
2. **One standard task:** E2 over E1b, with E10 for types, E6 for views, E5 from the kind's audience, E4 with
   synthesized personas, E9. One list (B1) serves N and P; appkit's `ask` reduces to it. Cost: a std or package
   module, and either the interface change or E10.
3. **Spec-first:** E7 + E8 + E4 seats. The spec's own example becomes real; late binding is free. Cost: hosted-app's
   view-per-person model changes most.

Combination 2 with E7's late binding inside the playground host (the host, not the app, expands the audience) keeps
the app code of 2 and the listing semantics of 3.

## 6. Questions only the human can answer

1. **Which mechanism is the one way for human tasks?** (a) host queues per role, as spec §20.1; (b) views moved
   to people, as hosted-app; (c) a new `ask` over `delegate`. The other two then reduce to it or are removed
   (§20.1 would be rewritten under b or c).
2. **Is a task answered by a typed value, by an app-drawn view, or either?** Value only (forms derive, N is
   served, hosted-app's cards go); view only (today; N needs the UI kit); either, the view optional (E6).
3. **When is a role resolved to people?** At asking (today; late joiners miss it) or at listing (E8; one task,
   shared).
4. **Where do the playground's people come from?** Synthesized per role; an Ista fixture; edited in the page and
   kept in the scenario; the project's host module.
5. **May the playground answer as someone outside the audience?** Yes, marked (tests the app's `holds`); or no.
6. **Std or package for the task vocabulary?** `/std/tasks` with a host seam; or a package with conventional keys.
7. **How are roles declared?** The registration constant; annotated enum variants (a language change); run-time
   registration only; derived from task kinds.
8. **Is first-answer-wins the only lifecycle?** Or claim and reassign too, before the module is fixed.
9. **Are roles per app or per installation?** Per app (today) or shared across installed apps.

## 7. What the page must make visible and doable

Visible:

- Every role the app has, with its title, and for each the tasks waiting for it now; also tasks addressed to one
  person, and a view of all tasks whatever the audience.
- For each task: its title, who it is for (role or person), which process asked and where in the code it waits,
  since when, its due time and next reminder if any, and what it is about (the data given with it).
- Who the people are and which roles each holds; who the page is currently acting as, at all times.
- Why a task is, or isn't, visible to the current identity: the audience, the person's roles, the checks the app
  made.
- After an answer: who answered, when, with what, and what the process did next; that the task left every other
  member's list.
- A task withdrawn by its process (deadline, cancellation) as withdrawn, not as vanished.
- An empty state that tells a role with no tasks from an app with no roles.

Doable:

- Choose an identity to act as; switch it without losing the others' state; hold several at once.
- Open a task and answer it as that identity, through the task's own view where it has one, or a form of the
  answer's type where it hasn't.
- Answer as someone not in the audience, and see the app accept or refuse.
- Leave a task unanswered and move time to its reminder or due time.
- Add a person, or give and take a role, and see inboxes change.
- Go from a task to the process that waits on it and to the line that asked; from a process to its open tasks.
- Start what a role may start (a page, a service) as that identity, to produce tasks in the first place.
- Repeat an answer sequence later (a scenario), identities included.

## Not verified

- Error 5903 on an annotated variant (taken from code-first-discovery §1; not rerun).
- That a delegated job's live extern call reaches the host with the arguments intact and cancels through
  `onCancel` when its future loses a `select` (read in `runtime.ista`'s comments and docstring, not run).
- Exporting a constant holding `Map<Role, String>` or phantom type arguments through `--const`.
- That lowering's closed instances of generic externs are available where the interface is described.
- Several seats' executors in one page (each works alone; `localStorage` keys include the person).
