---
description: product-value evaluation of every playground idea (axes A–H) from the newcomer's and the platform developer's seats — first-five-minutes journeys under combinations of ideas, the 20% that gives 80% per audience, where one playground serves both and where they pull apart, what would mislead or frustrate, three end-to-end product shapes, missing ideas, contradictions with earlier decisions and the questions for the human; read before choosing the playground's scope and order
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, product, audiences, journeys, scope]
---

# Evaluation: product value, all axes, from the two audiences' seats

This file judges **value**, not build cost. Build cost is in the sibling evaluations (`eval-execution.md` and
the others beside it). "Size" below is the size of the **product surface** an idea adds (what a person must
learn, what we must document and keep), not an estimate of the work.

Marks: **[code]** I read it in the repo today; **[research]** from the research files, not re-checked;
**[search]** a web-search extract of 2026-12-29, page not opened; **[hypothesis]** no evidence found, with a
cheap test where I have one. N is the newcomer, P the platform developer.

## 0. What decides most

1. **P has no first five minutes today.** Outside this repo nobody can create or run an app like hosted-app:
   no template has a process, a view or a role; appkit, uikit and the host live in `examples/`, which
   nothing may import; there is no `dev` command; the people are three TypeScript objects **[code, research]**.
   For P, a runnable app in one command (H3 + A2 + the placement decisions D5 and F4) is worth more than any
   panel, and every panel is worth nothing before it.
2. **N's five minutes exist but start with six steps.** Node from 24.19, `npm i -g`, `ista init` (a
   question), `make run`, replace `main.ista`, then real five-second waits and Ctrl+C **[code:
   `start/install.md`, `start/quickstart.md`]**. The starter program is `greeting("world")` in live code: it
   shows nothing durable.
3. **The language's own aha is "kill it, run it again, it goes on"** (the quickstart's whole point). No idea
   in the list puts that on the page. B2 scrubs history and B10 (sibling) re-runs segments; neither is a
   Kill button. See M1.
4. **The flagship example can't be answered through B1 as written.** `expense` waits on
   `answers.receive()`, an inbox the host fills by calling the start `answer(approved)` **[code:
   `start/what-is-ista.md`]**. B1 lists external calls and timers. The wait a newcomer most wants to answer
   is neither. B1 needs its other half: forms for the program's starts (M2).
5. **Every edit wipes P's state today.** hosted-app accepted "stores are wiped on a new build" and keeps
   the backend in memory **[code: `messaging-design.md` §0]**. So P's loop is: edit, lose the request, request
   leave again as Sara, switch to Ali, look. Replaying a scenario (B7) or continuing on the new code (B11,
   sibling) is what makes a dev loop, not a nicer panel.
6. **A "view as" switch is real here by construction, if it switches the person.** One `holds` function
   answers both the platform's listing filter and the app's own `holds` extern **[code:
   `platform/installation/installation.ts`, `platform/slots/slots.ts`, `contract/people.ista`]**. It turns
   false the moment the playground filters by **role** itself, because roles aren't identities and `ask`
   expands a role to its members when asked **[code: `appkit/inbox/inbox.ista`]**.
7. **The two audiences share a vocabulary and a core, not a page.** Waits, answers, time and history are
   common. The frame, the defaults for externs and time, identity, where code is edited and what persists
   all differ (§6).
8. **No vendor of durable execution was found offering a run in the browser with nothing installed**
   **[search]**: Temporal, Inngest, Restate and DBOS all begin with a local server or library. That is the
   clearest differentiation an N playground has. Whether it raises adoption is unproven: neither research
   pass found a study **[hypothesis]**.
9. **Coding agents are a third audience the list holds only under G4.** The product already ships a skill,
   a benchmark of it and a docs page for them **[code: `start/coding-agents.md`, `skills/ista/`]**. An API
   under every action lets an agent run and answer what it wrote.
10. **The commercial case isn't written anywhere.** `docs/product/` doesn't exist and no doc mentions
    pricing or a business model **[code: searched]**. I assume the platform is what is sold and the language
    is its funnel. If that is wrong, the order of §8's shapes changes (Q2).

## 1. Evidence and confidence

- **WebFetch refused every domain** today, as it did for `prior-art.md`. All market facts are search
  extracts. I re-searched the claims this file leans on; none contradicted the earlier research.
- Confirmed by search today: Go's fake time and timed playback; Camunda's test mode can't fire a timer by
  hand (next docs) though the 8.2 Play could skip one; Trigger.dev's dashboard skips time waits and completes
  or times out a token, mirrored in its MCP tools; Temporal's dev-server time skipping is in pre-release CLI
  builds with a parent/child clock bug; Convex's "Act as a user" is a mock identity for one run; Supabase's
  SQL editor runs as `postgres` and bypasses row policies, which third-party guides call the main testing
  trap; Step Functions Local sends a state with no mock to the real endpoint; Inngest's dev server serves
  MCP at `/mcp`; ServiceNow's impersonation is documented for testing, approvals included; Val Town winds
  down on 2027-01-10; Gleam's tour is named the onboarding highlight in two reviews.
- Not found: any number for "a playground raises adoption"; newcomer complaints about durable-execution
  onboarding beyond one secondary roundup; first-hand praise of local dashboards (one third-party review
  calls Encore's "exceptionally polished").
- Storybook's State of JS figures (56.1% in 2025, 64.2% in 2026) came without labels in the extract. I read
  them as "have used"; unverified.
- Code facts were read at `0960a86ece`. I ran nothing.

## 2. The two audiences

| | N: newcomer | P: platform developer |
| --- | --- | --- |
| Arrives from | a link, the landing, a docs page | a decision to build an app on the platform |
| Has installed | nothing | Node, the package, an editor |
| Question | "Is this real, and is it for me?" | "Show me my app as each of its people, now, after my edit." |
| Success in five minutes | saw a function wait for days, answered it, killed it, saw it go on, changed a line | created an app, opened it as two people, moved a request through, skipped a day to a reminder |
| Edits code | in the page, one file | in their own editor, a package with dependencies |
| What the feature is worth | acquisition | activation and retention of builders, and, if the platform is sold, conversion |

## 3. The first five minutes

### 3.1 Newcomer

| Combination | Minute by minute | Delivers | Lacks |
| --- | --- | --- | --- |
| **Today** | install Node 24.19+, install the package, `ista init`, `make run`, paste the countdown, wait 10 s, Ctrl+C, run again | the real aha, on the real tool | six steps before it; logs as JSON lines; nothing to answer |
| **Docs Run button only** (A1 without a page, B6) | reads the quickstart, presses Run, sees four steps "5 s apart" at once | "it runs", inside the page they were on | no kill, no answer; hidden setup runs unseen; externs need silent answers |
| **Await playground** (A1, B1, M2, B6, M1, share) | 0:00 the page opens on the expense example. 0:20 Run: `askManager` logged, the function waits, two rows: "an answer" and "timer, 5 days". 1:00 answers Approve through `answer`'s form: "paid". 2:00 Run again, skips five days: "nobody answered". 3:00 presses Kill, then Start again: it goes on from the wait. 4:00 changes `5d` to `2d` | both ahas, zero install, a link to share | values at each step; line-level view |
| **The same with history** (+B2, +B4) | as above, then scrubs the commits and sees `claim` saved at each; "answer this differently" forks | the landing's SnapshotWalk, real and theirs | nothing an N needs in five minutes |
| **Tour** (+M3) | lesson text beside the code, one idea per step | a path, not a sandbox | more content to write and keep |

The third row is the smallest that carries the language's claim. The second teaches less than the landing
does now. The fourth adds depth, not reach.

### 3.2 Platform developer

| Combination | Minute by minute | Delivers | Lacks |
| --- | --- | --- | --- |
| **Today** | clones this repo, `npm run examples`, edits `leave/`, restarts by hand, redoes the request after each edit | works for us only | everything outside the repo |
| **Runnable app** (H3, A2, C5, D3, E4, E5, B6) | 0:00 `ista init app`, `ista dev`. 0:30 the page lists the app's pages and services and a person per role. 1:00 as Sara, "Request leave". 2:00 as Ali: To do holds it; approves. 3:00 a second request; skips a day; Ali's notice appears. 4:00 edits the view's title; the page reloads and **the requests are gone** | the journey exists | state across an edit; where a case waits |
| **Studio** (+B1 for instances, +M5, +B7 or B11) | as above; a list shows `leave/7` waiting at "approval", reminder due in 23 h; after an edit the list says which cases went on and which couldn't, and a saved scenario replays to where they were | a dev loop | views alone; data |
| **Full studio** (+D1, D2, F1, G) | opens the approval view alone with sample props; browses `balances` | breadth | — |

The second row is the precondition. The third is where P stops redoing things by hand.

## 4. Every idea, by value

Size: **S** one control or a panel over data that exists; **M** a new panel plus a concept to learn or an
artifact to author; **L** a new surface (a page, a command, a package) with its docs.

### A. Where it runs

- **A1 Browser only.** N: high. It removes the install, the only shape where a link ends in a running
  durable function. P: low. P's app needs its TypeScript host modules, packages and a database; a browser
  build of hosted-app is a showcase, not a tool. Risks: 750 KB gzipped before the first run **[research]**,
  so load on the first Run, never with the landing; behaviour nicer than reality (nothing fails, nothing is
  lost) unless M1 or B10 is there; one browser tested. Needs B1, M2, B6, a policy for B8. Enables H4, the
  docs button, share links. Size L.
- **A2 Local dev server.** N: medium, as the step after the playground: the same wait list on their own
  files. P: high, the precondition (§0.1). Risks: a fork or replay calling real hosts (§7.3); state wiped on
  each build (§0.5). Needs H3, a discovery choice (C5 costs the author nothing), D5 and F4 settled. Serving
  its own page avoids the hosted-page-to-localhost failures **[search, research]**. Size L.
- **A3 One core, two shells.** Value is indirect and real: what N learned on the website is the tool they
  get after installing. That is retention across the install step **[hypothesis]**. Risk: "one UI package
  for both" overreaches. Panels and the protocol are shared; the frame and defaults aren't (§6). Designing
  the protocol before a second shell has used it invites churn. Size M on top of the first shell.
- **A4 Editor shell.** N: none. P: low to medium. The wait list beside the code is pleasant, but seats side
  by side (D3) need a browser, and it is a third shell to keep. A link from each row to its source line gives
  most of it. No evidence found that users prefer a webview. Defer. Size M.
- **A5 Where the code lives.** No value a user sees. One product consequence: public `ista/compiler` and
  `ista/language-service` entries let others embed a runnable Ista in a blog, a course or a docs site. For
  the tech evaluations to settle.

### B. Execution control

- **B1 Pending-await list.** N: high, the centre: "the program is waiting for you". P: high, as the list of
  cases and where each stands. Gaps to close: waits answered by calling a start (§0.4, M2); one line of
  source showing as three rows (parked wait, job loop, extern call) and std's own waits showing at all
  **[research]**; 41 starts for `leave`, private ones included **[research]**. Size M.
- **B2 Commit timeline and fork.** N: medium to high once B1 is there: "what if nobody answers?" without
  starting over. P: medium: reproduce a bug from the step before it. Risks: a live `main` has no commits, so
  the timeline is empty for the simplest program **[sibling]**; a variable no longer needed isn't saved, which
  reads as a bug unless the page says so; under A2 a fork re-calls real services (§7.3). Size M to L.
- **B3 True pause per segment.** N: low to medium. The waits a newcomer cares about already stop. It does
  show "every ista await commits". P: low. Mainly an enabler (run to a waypoint, sibling's B12). Size S.
- **B4 Recorded statement trace.** N: medium: the familiar "step through", and it is what the landing
  animates. But it teaches at the statement, and Ista's lesson is at the await. P: low to medium; they have
  logs and tests. Risk: the raw trace repeats declaration lines and shows wrappers **[research]**, which
  looks broken. **[hypothesis]** await level is enough for N; test: five people on a B1 + B6 prototype,
  count who asks for line stepping. Size M.
- **B5 Live statement stepping.** N: low over B4. P: low to medium, and P expects a debugger in their own
  editor or DevTools, which is the source-map option. Cross-origin isolation headers touch every embed of
  the site. An interpreter is a second engine, and tools apart from the production engine are the ones that
  got abandoned (DBOS debugger, Zeebe Play, Step Functions Local) **[research, search]**. Size L.
- **B6 Virtual clock.** N: high, the second aha: five days in a click. P: high: reminders, due dates and
  the yearly schedule can't be seen otherwise. Camunda documents the lack; Trigger.dev and Temporal's
  pre-release ship the skip **[search]**. Risks: an automatic jump firing the deadline while the person
  fills the form **[sibling]**; several clocks drifting apart (Temporal's bug). So one clock per session,
  always visible, each move recorded as an event. Size S to M.
- **B7 Scenarios.** N: medium: a link holding the program and the answers given is the sharing loop. P:
  high: the cure for §0.5, and sessions kept as regression tests (Camunda's scenarios, Storybook's play
  functions). Risks: a replay that no longer fits edited code must say which step failed to match, not go
  on silently; export as a test is blocked for code that delegates inline **[sibling]**. Size M.
- **B8 Synchronous externs and constants.** N: a day-one **problem**, not a feature. The first examples
  call `askManager(claim)`, `pay(…)` and `greeting("world")`, all synchronous **[code]**. A policy is
  needed (Q6); answering in mid-segment by a blocked worker is low value. P: low; real hosts answer. Size S
  for presets and visible automatic answers, L for a blocked worker.

### C. Discovery

What a user sees of discovery: what they write so a thing shows up, and what the page says when it doesn't.

- **C1 Central registration constant.** P: high fidelity. It is the `App{…}` they already write **[code:
  `leave/app.ista`]**, so the playground lists what the platform lists. A thing left out is missing in
  both, which is honest. Conflicts with the 2026-12-19 decision (§11). Size S for the author.
- **C5 Run-time self-registration.** P: nothing new to write, and again playground and platform agree.
  Fails closed: an `init` that panics lists nothing, so the empty page must show the panic. It can't list
  what isn't registered: views, previews, tables. Size S.
- **C2 Annotation per thing.** P: reads well and is where the thing is. For pages and services it would be
  a second listing beside `App{…}`, two homes for one rule. Good for what the platform never lists:
  previews (D2) and tables (the ORM already). Size M.
- **C3 Typed constant per thing.** As C2 without a language change. A fit for previews. Size M.
- **C4 Traits or marker types.** Structural conformance makes things appear that nobody marked
  **[research]**. A list with strangers in it costs trust. Low.
- **C6 Conventions.** Break silently on a rename and carry no title or role. Low for P. N needs none: the
  one file is the program.
- **C7 Interface as the single manifest, last good kept.** P: high as a robustness rule: broken code never
  blanks the page (§7.5). N: not applicable.

One rule for the product: **what the playground lists as an app's pages, services and roles is what the
platform would list**, by the same mechanism. Only things the platform doesn't list may use another.

### D. Views and UI

- **D1 View gallery.** P: medium to high. It ends "to see the approval view I request leave as Sara and
  switch to Ali". The pattern is mainstream (Storybook) **[search, labels unverified]**. Risks: hosted-app's
  views ask their process for data (`serves`, queries), and previews crash on missing context (SwiftUI,
  Compose) **[research]**. Note that `kitchen/` and `showcase/` already are galleries written as ordinary
  apps **[code]**: a gallery may reduce to "an app of previews". N: none. Size M.
- **D2 Preview declarations.** P: medium. Authoring upkeep is what kills galleries (Uber's move to Ladle)
  **[research]**. So derive a default from the props type first; previews stay optional. Size M.
- **D3 View as a user.** P: the top item. Seats side by side are also the landing's `LeaveCase` made real,
  so N benefits as a viewer of a demo, not as a user of a tool. Size M.
- **D4 Drawing protocol as the UI seam.** P: indirect, through panels written in Ista. N: lets an example
  show a UI with no React. There are three ways to do a UI in the repo **[research]**; D4 is the chance to
  leave one. Risk: freezing uikit's contract early. Worth what G is worth. Size M.
- **D5 UI kit placement.** No user sees it, yet it gates H3: a template can't import an example. Options
  in Q10.

### E. Inboxes, roles, identity

- **E1 Inbox as a filter.** P: high as a model (one list, seen through a role). It needs the audience
  kept with the task: `Listing` holds a title and a place only **[code: `contract/mailbox.ista`]**. And it
  exposes a platform question (Q4): today a person given the role later doesn't see work already asked, so
  "the Approvers' inbox" and "what Hana sees" can differ. A playground showing the first would mislead.
- **E2 Standard human-task module.** N: high. "Wait for a person" becomes one call, and the page shows the
  task with a form made from `T`, with no UI kit and no host code. Today the newcomer writes an inbox, a
  start and an extern for one approval. P: medium: one inbox across apps; but appkit's `ask` shows a view,
  which is richer. With the spec's `reviewQueue(role)` example **[code: `spec/20-examples/02`]** there are
  already two shapes; E2 must not become a third (Q5). Size M.
- **E3 Host-visible inboxes.** N: medium. "Send to `answers`" as an action would drop the `answer` start
  from the first example. P: low. M2 gives N the same ability with no language change. The name collides
  with appkit's Inbox (Q9). Defer.
- **E4 Identity model.** P: high. A mock identity for one call (Convex) is honest only when labelled as
  one. Real seats (ServiceNow, documented for testing approvals) are what a multi-person process needs
  **[search]**. Here the session is a header naming a person and one directory answers everything
  (§0.6), so real seats cost little. "Why is this visible" (Firebase's rule monitor) is medium, later.
- **E5 Roles declaration.** P: what matters is that a cast exists at minute zero: one person per role and
  one with none, made from the roles the app registers. Any source serves; run-time registration costs the
  author nothing. Size S.

### F. Data

- **F1 Table browser.** P: medium, and expected: Convex, Encore, Prisma and Drizzle all have one
  **[research, search]**. But the leave app uses hosted-app's mock `Table<R>`, and no app joins the ORM to a
  UI **[research]**, so a browser over the ORM serves an app nobody has written. It follows F4. Edits made
  there bypass the app's rules (Supabase's trap) and must say so. Size M.
- **F2 Browser database.** N: low; no newcomer example has a database. P: low; they run locally. Worth it
  only for a hosted showcase of a whole app. Defer. Size M to L.
- **F3 Query console.** P: low to medium (Convex's function runner is the comparable). The general form,
  a scratch start in a running app, reduces to M2. A read that commits a snapshot **[research]** must not
  look free. Size M.
- **F4 ORM placement.** A decision, not a feature. As the first outside panel it is the honest test of G.

### G. Plug-ins

- **G1 Tiers.** Tier 1 (forms and tables from types) is what both audiences get for nothing: high. Tier 2
  (a panel as data, possibly in Ista) is a real differentiator: medium. Tiers 3 and 4 are low now. The
  language is unreleased and has no third-party libraries, so an extension API would have no users, and
  churn in such APIs is a recorded cost (Storybook, Nuxt, Stately) **[research]**.
- **G2 Contribution through the manifest.** Low until a second library exists. Decide with the ORM panel.
- **G3 Built-ins as plug-ins.** Nothing a user sees. Motia made everything a plug-in and is deprecated;
  Ladle allows none and is criticized for it **[research]**. One product condition if plug-ins are
  promised: a built-in panel has no power a plug-in can't have.
- **G4 API under every action.** High for agents (§0.9) and for tests and the CLI. Inngest, Trigger.dev
  and Cloudflare all expose their dev tools' actions to agents **[search]**. **[hypothesis]** an agent that
  can start, answer and skip time writes more correct Ista; test: a skill-bench task set with and without
  such a tool. Size M.

### H. Packaging

- **H1 Language playground.** §3.1 row three. Size L.
- **H2 Platform studio.** §3.2 rows two and three. Size L.
- **H3 Init template.** P: high, the precondition. N: medium, and cheap apart from the playground: today's
  default starter has no durable function, and the quickstart begins by replacing it **[code]**. Size M.
- **H4 Landing page.** N: high for trust. Nothing checks the scripted behaviour against the programs
  **[research]**. Real runs need pacing, so each demo is a recorded scenario (B7) played over the real
  core, with "open this in the playground" beside it. `OldAndNew` stays static. Size M.

## 5. The 20% for each audience

**Newcomer** (all acquisition):

1. A1 with a curated example that is already about waiting.
2. B1 together with M2: answer a wait, by an extern's result or by calling a start.
3. B6: skip or jump time, with the next wake visible.
4. M1: kill and start again.
5. A share link (the code-only part of B7).

A policy for B8 is required with these, as a cost. B2, B4 and E2 are the next tier. B3, B5, all of C, D
(except as demos), F and G give N little.

**Platform developer** (activation, then retention):

1. H3 + A2: an app that exists after one command and rebuilds on save.
2. D3 + E4 + E5: a cast of people, switching the real identity.
3. B6: one visible clock for the installation.
4. B1 as a list of cases with where each waits, plus M5, what the app sent out.
5. Surviving an edit: B7 replay, or B11.

D1, D2, F1 and C7 are the next tier. G tiers 3 and 4, E3, C4, C6, B5, F2 and A4 are cost with little
return now.

**Neither audience needs** the plug-in ecosystem (G2, G3, tiers 3 and 4) for its first five minutes. It
has no commercial case until there are libraries. It is a cost: say so when it is scheduled.

## 6. One playground or two

**Shared, and worth building once:**

- the session core: start, list waits, answer, fail, time out, move time, inspect, fork;
- a row for a wait, with a form typed from what it expects, and a label saying who answered;
- the clock control and the history, with clock moves in it;
- the visual language the landing already has (waiting, running, failed; code left, instance right);
- the recorded scenario, and the API under the actions.

**Where they pull apart:**

| | N | P |
| --- | --- | --- |
| Code is edited | in the page | in their editor; an editor in the page would be a second source of truth |
| An extern with no answer | may be answered automatically, visibly | goes to the real host, visibly, or waits for a person |
| Time by default | jumps when everything waits and nobody is typing | holds until moved |
| Identity | none: "you are the outside world" | seats, each a person |
| Discovery | none: the file is the program | the app's registered structure |
| State | gone on reload, kept in a link | kept across restarts, seeded, reset on request |
| Words | program, function, await, answer | app, page, service, case, To do, role |
| Trust | runs strangers' code in a browser sandbox | runs project code and panels on the developer's machine |

So A3 holds for the core and the panels, and fails for the frame. The options:

- **One page with a mode.** Least code, but P's words leak into N's page and N's defaults into P's.
- **Two frames over shared panels** (A3 as written, minus "one UI package"). Each has its own defaults.
- **A studio, plus Run buttons in the docs.** N gets no page of its own; the cheapest N offer and the
  weakest (§3.1 row two).

Val Town closes on 2027-01-10, blaming rivals in cloud computing **[search]**; commenters on the
announcement named its "Val-specific ways of building" as an obstacle **[research]**. That argues against
a P tool that owns the editing; it says nothing against an N playground.

## 7. What would mislead or frustrate

Each item states the behaviour the page must have. They are written to be tested.

1. **Silent mocks.** An extern answered without the person is a row saying "answered automatically" with
   the value, which they can change and run again. No result is ever invented without that row.
2. **Silent reality.** Under A2, a call that reached a real host module says so in its row. A session can
   be set so that nothing leaves the machine. Step Functions Local's default (no mock means a real call)
   is the documented trap **[search]**.
3. **Replays that re-do real things.** A fork or a scenario replay never calls a real host by default; it
   uses the recorded answers, or asks. Every re-executed call is marked as replayed.
4. **"View as" that changes only the page.** A seat is a person, never a role. Switching it changes the
   identity the host stamps on every message, by the door production uses, and `holds` and `membersOf`
   answer from the directory the page shows. From any seat, a page or service that isn't listed can still
   be **tried**, so the developer sees whether their code refuses it. `Page.who` only filters
   **[research]**, and "hidden isn't protected" is the recorded failure of Django's and Convex's tools.
5. **Code that doesn't compile.** The diagnostics come first. The last good program stays on the page,
   marked as not the current text. Nothing is reset by a half-typed edit: state is dropped only by an
   action the person takes. Under A2 the last good listing stays (C7) and each panel names the build it
   shows.
6. **An edit that strands waiting cases.** After a build, each waiting instance is shown as one of: went
   on with the new code, stays on its old build, can't be taken over (with the reason). The rules exist
   and are documented **[code: `concepts/versions.md`]**; today a newcomer meets them as `The context
   'countdown' runs another program` and a note to delete a folder.
7. **Empty states.**
   - No instances: the starts that can begin one, each with its form.
   - An empty To do: who does hold tasks ("Ali has 1").
   - An empty table: how to seed it.
   - A view with no preview: a form from its props type; one that needs data from a process says which
     query it lacks.
   - A program with no durable code: no empty timeline. The page says that live code isn't saved, which is
     itself a lesson.
   - An app whose `init` failed: the panic, not a blank listing.
8. **Time.** "Now" is always on the page, with the next wake. A jump never fires a deadline while a form
   for that wait is open. A move of the clock is an event in the history, unlike Temporal's activity
   operations, which leave none **[research]**.
9. **A playground where nothing ever fails.** The docs say `pay` may be called twice. A page that can't
   show that teaches the wrong model. M1 or B10 must be reachable from the first example.
10. **Lists with strangers.** Private functions, std's own waits and the job loop are not listed. One line
    of source is one row.
11. **Forms that don't match the code.** Fields come in declaration order; a `Time`, a `Duration` and a
    `Decimal` get inputs of their kind; a type with a hand-written codec says it takes raw JSON and why.
    Today's schemas sort fields and reduce `Time` and `Decimal` to plain strings **[research]**.
12. **Hidden setup.** A Run button on a docs fragment shows, on request, the whole program it ran.
13. **One name for two things.** `/std/inbox`'s `Inbox<T>` and appkit's Inbox (To do) never share a label
    on one page (Q9).
14. **Weight.** The compiler loads on the first Run, with progress shown. Reading the landing or a docs
    page costs nothing more than today.
15. **Rows edited behind the app's back.** An edit in a table browser is marked as outside the app's
    rules, and appears in the history.

## 8. Three product shapes

Each is coherent by itself. They differ in which audience is served first, not in the core.

### Shape 1: the await playground (N first)

- **First:** A1; B1 with M2; B6; M1; a B8 policy; five curated examples drawn from the tested programs in
  `website/programs/`; a share link. Then the docs Run button and H4 over the same core.
- **Defers:** A2, all of C, D3, E, F, G, B4, B5. B2 comes second.
- **Gives:** the claim nobody else shows in a browser (§0.8); an honest landing; the starter fixed (H3 for
  N).
- **Costs:** P still has no first five minutes; the core is shaped without seats or many instances and may
  need reshaping.
- **Fits if:** adoption of the language is the near goal.

### Shape 2: the runnable app (P first)

- **First:** H3 with an app template; A2; C5; D3, E4 and E5 with a generated cast; B6; the list of cases
  (B1) with M5. Then B7 or B11 to survive an edit. Then D1, D2, F1.
- **Defers:** A1 and the website. N gets `ista dev` on the plain starter, still behind the install.
- **Gives:** the platform's missing journey; appkit, uikit and the host out of `examples/`, which the
  platform needs anyway.
- **Costs:** the largest; blocked on Q3, Q4, Q5 and Q10; N's funnel unchanged.
- **Fits if:** the platform is what is sold and outside developers are expected soon.

### Shape 3: one core, thin in both (A3 first)

- **First:** the session protocol and the wait, clock and history panels, shipped at once as a browser
  page for one file and as `ista dev` for a project with its real hosts. No app panels; hosted-app's
  present page stands beside it. Then panels arrive as contributions, the ORM's first (F4 as G's test),
  and G4 from the start.
- **Defers:** D1, D2, E1, F1 as built-ins; H4.
- **Gives:** the shared 20% to both; the "unified" claim tested early; agents served from day one.
- **Costs:** P gets a debugger for processes, not a runnable app, so §0.1 stays open; two shells are paid
  for before either audience is fully served; a plug-in contract fixed with one client.
- **Fits if:** the tool itself is to be the product's identity and both audiences can wait.

**What the evidence says, short of choosing:** Shape 1 has the clearest differentiation and the least to
decide first, and its return is unmeasured. Shape 2 meets the larger gap, and its first step is needed by
the platform whatever the playground becomes. Shape 3 serves neither audience's first need first. A
sequence of Shape 1's first step and then Shape 2 shares the core without paying for Shape 3's breadth.
The choice turns on Q1 and Q2.

## 9. Ideas missing from the list

The sibling's B9 to B14 stand; I add the product view to two of them and list what is still absent.

- **M1 Kill and start again.** A button that ends the process and one that starts it over the same store.
  It is the quickstart's own demonstration (§0.3). With B10 beside it ("stop between two saves"), the page
  can show a call made twice. N: high. P: medium, as a rehearsal of a restart. Size S.
- **M2 Call forms for starts.** The other half of B1: each function a host may call, with a typed form,
  shown where it can answer a wait. Motoko's Candid UI is the precedent **[research]**. It needs a rule
  for which starts are shown (§10.1). N: high. P: high (start a service, deliver a message). Size M.
- **M3 A guided tour.** Lesson beside code, as Gleam's **[search]**. The docs' tutorials are already
  tested programs with parts, so a tour may reduce to "open this step in the playground". N: medium to
  high. Size M, mostly content.
- **M4 What happens to waiting cases after an edit, shown** (the product face of the sibling's B11). For
  P it is a rehearsal of a deploy: "will this change strand cases?" No comparable tool found shows that.
  P: high. N: medium. Size M.
- **M5 An outbox.** What the program did to the world that returns nothing: notices, e-mails, reminders.
  Without it a reminder fired by a time skip is invisible. Rows carry who answered, as in §7.1. N: high
  (`askManager`). P: high (`notify`). Size S.
- **M6 Seed and reset.** A seed the dev server runs on an empty store, and export or import of a
  session's state, as Firebase's emulator does **[research]**. P: medium. Size M.
- **M7 The agent's seat.** G4 named as an audience: the session described so that an agent can list
  waits, answer and move time, and a line in the skill saying so. Size S on top of G4.
- **M8 Try what isn't listed.** §7.4 as a feature: from any seat, attempt any page or service, and see
  the app's own refusal or the lack of one. It finds missing checks. P: medium. Size S.

## 10. Language and toolchain changes with a product case

For the tech evaluations to cost. Each is stated as what the author or user gains.

1. **Which functions a host may be shown.** Today a whole build's starts are "every function … a host may
   start that isn't generic" **[code: spec §17.3]**: 41 for `leave`, 9 of them private **[research]**. For
   M2 and for safety, a private function should be no start unless named. Options: (a) change the default
   in §17.3 so a `_` function is a start only through `--start`, a constant or `runtime.keyOf`; (b) keep the
   rule and add `private: true` to each start in the interface (`src/definition/formats/interface.ts`), the
   page filtering. (a) also shrinks what a platform exposes.
2. **Forms that follow the code.** Field order and the declared type of a nested field in the interface's
   schemas (Q7 of the discovery research), so §7.11 can hold. Area: the interface description
   (`src/compiler/lowering/synthesized/boundary/program-interface/`), spec §17.3 and §17.4.
3. **A typed human task in std** (E2), if Q5 goes that way:

   ```ista
   from '/std/tasks' import ask, Audience

   ista async fn expense(claim: Claim) -> String:
     await select:
       case ask<Bool>(to: Audience.AnyOf(Role.Managers), title: `Expense of ${claim.person}`) as approved:
         if not approved: return "rejected"
         pay(claim.person, claim.amount)
         "paid"
       case time.delay(5d): "nobody answered"
   ```

   A sketch, not compiled. One extern a host implements; the page draws a form from `T`. appkit's `ask` would then be this plus a
   view. Areas: a new std module, spec §19 and the §20 examples, `appkit/inbox/inbox.ista`. It replaces
   three lines of the first example and the spec's `reviewQueue`.
4. **The audience kept with a task** (E1), if Q4 goes that way: `Listing{title, place, audience}` in
   `contract/mailbox.ista`, with membership read when a person looks. A change to the example's contract,
   none to the language.
5. **Previews** (D2). Two spellings to choose from, sketched and not compiled; the first needs functions'
   annotations in the interface, the second constants found by type:

   ```ista
   @Preview{of: approval, title: "three days"}
   fn threeDays() -> ApprovalProps: ApprovalProps{requester: "Sara", request: sample}

   const approvalPreviews = previews(approval, ["three days": ApprovalProps{requester: "Sara", request: sample}])
   ```

   Areas: spec §5.5 and §17.3, `InterfaceStart`, or `exportedConstants`. Views aren't starts today, so
   either needs the gallery's own way to mount one (D1).
6. **Help text in forms.** A start's and an extern's docstring in the interface, as the form's
   description. Fields take no docstring (§2.3) **[research]**, so per-field help needs a field annotation
   or a change to §2.3. Low priority.

Not proposed: annotations on enum variants for role titles. The `App.roles` map already gives them.

## 11. Contradictions with earlier decisions

| Earlier decision | Idea that meets it | Proposed resolution |
| --- | --- | --- |
| Apps register through contract externs; "no `--const`, no interface file" (human, 2026-12-19) | C1, C2, C3, C7 | Keep registration as the one listing of pages, services and roles (C5). Use static marks only for what is never registered: previews, tables. Or reopen it (Q3) |
| "The host checks identity only … roles are checked in ista" (`architecture.md`) | E1's filter by role, D3 | The playground switches the person and filters nothing itself (§7.4) |
| Playground "left out: nobody has shown the compiler running in a browser" (`language-docs/design.md`) | A1 | The premise has expired: it was run **[research]**. The decision can be retired |
| "Plain Markdown only, no MDX" (`website/README.md`) | docs Run button | Added when a code block is rendered; the page's text and its `.md` form don't change |
| `examples/orm` "for now"; "an example may import nothing of another" (ORM D1, 2026-12-24) | F1, F4, H3, D5 | A template can't rest on examples. Q10 must be answered before H3 |
| Spec §20 shows role work as a host queue, `reviewQueue(role)`; appkit shows a view to each member | E2, E1 | One shape (Q5), and the spec example rewritten to it |
| "Persistence across a backend restart is out of scope"; stores wiped on a new build | A2, B7, M4 | In scope for a dev server: an edit loop that loses state is the main frustration (§0.5) |
| Live refresh "would need the host to know when a page's data changed: … outside this task" (`hosted-app/decisions.md`) | D3 side by side | Seats side by side make staleness visible. Either it comes into scope or the page shows when a seat last updated |

## 12. Questions only the human can answer

1. **Which audience first?** Shape 1 (N), Shape 2 (P), Shape 3 (both, thin), or Shape 1's first step and
   then Shape 2.
2. **What is sold, and to whom?** (a) Outside developers build apps on a hosted platform: the studio is
   the product, Shape 2. (b) Our own apps first: the studio is internal, with a lower bar. (c) The
   language is the product for now: Shape 1.
3. **Does the 2026-12-19 registration decision stand?** (a) Yes; static marks only for what isn't
   registered. (b) `App` becomes a top-level constant read from the interface, and `init` passes the same
   value to `run`: one value, two readers. (c) Annotations replace the `App` value.
4. **Who sees a task asked of a role?** (a) Those holding the role when it was asked (today). (b) Whoever
   holds it when they look (the audience kept; a role inbox becomes true). (c) Both, chosen per `ask`.
5. **One shape for a human task?** (a) A typed `ask` in std, appkit's built on it, the spec example
   rewritten. (b) appkit's only; N answers through start forms. (c) Leave the two there are.
6. **N's default for an extern nobody answered?** (a) Ask for every one. (b) Answer those returning
   nothing automatically and visibly; ask for the rest. (c) Answers from the example's own test, shown.
7. **Does N's work persist?** (a) A link only. (b) Saved snippets with an address. (c) Nothing.
8. **Does P's page have an editor?** (a) None; their own. (b) Read-only source with "open in editor".
   (c) A full editor.
9. **One vocabulary.** "Inbox" for the std queue or for To do; "process", "instance" or "case"; "start" or
   "service". The page, the docs and the spec should use one of each.
10. **What leaves `examples/`?** For each of the drawing contract, the UI kit, appkit, the host and the
    ORM: stays an example, a package, or std. H3 can't ship before this.
11. **Are coding agents an audience of version one?** (a) Yes: G4 and M7 from the start. (b) Later.
12. **Can anything be measured?** Is there, or may there be, any count of visits from the landing to
    Install? Without one, the case for N stays a hypothesis.

## 13. Requirements on the page, for a UX designer

What must be visible and doable. No layout is implied.

**Both audiences**

- The current state of every running thing: running, waiting (for what, since when, until when),
  finished with its outcome, failed with its message and place.
- Each wait as one item, named by its waypoint or by its source text, with a way to its line of code.
- For each wait, the actions it allows: answer with a typed form, fail, time out, leave to the real host.
- For each function a host may call: a typed form, offered where it can answer a wait.
- Who answered each thing: the person, an automatic answer, a real host, a replay.
- Now, the next wake, and controls to skip to it and to move by an amount. Whether time is held or
  jumping.
- What the program sent out that returns nothing (the outbox), and its logs.
- The history of the session, clock moves included, and from any point "go on differently from here"
  without losing the original.
- Kill, start again, reset. Reset is never implicit.
- When the code doesn't compile: the diagnostics, and that what is shown belongs to the last good code.
- After an edit: what happened to each waiting thing, and why.
- Save and reopen a session; share it.

**Newcomer only**

- An editor with errors as they type, hover and completion.
- A set of examples to open, the first about waiting for a person; one press to run.
- The whole program a docs Run button ran, on request.
- Nothing to sign in to, and no word from the platform's vocabulary.
- Progress while the compiler loads, on the first Run only.

**Platform developer only**

- The app's pages, services, schedules and roles, as the platform would list them; when `init` failed,
  the failure.
- A cast of people with their roles, editable; the current seat always visible; two or more seats at once.
- For each seat, its pages, its To do and what it follows, as that person gets them.
- A way to try what a seat isn't shown, and the app's answer.
- Why a task is or isn't in a seat's list.
- The list of cases across the app: what started each, for whom, where it waits.
- Which build each case runs on.
- Whether a call reached a real host module, and a setting that nothing leaves the machine.
- Each view alone with sample props, and the events it sent.
- Tables with their rows; an edit made there marked as outside the app's rules.
- Seed and export of the session's state.

## 14. Not verified

- Any cited web page in full (§1).
- That a playground raises adoption, for any language.
- How P's developers would rank D3, B6 and surviving an edit: the order in §5 is from the code's gaps and
  comparables, not from users. There are none to ask yet.
- Whether hosted-app's views can be previewed alone without their process: read, not tried.
- The sibling evaluations' costs, which I didn't weigh against the values here.

## Sources

Searched 2026-12-29; extracts only.

- Go playground, fake time: https://go.dev/blog/playground
- Camunda Play and test mode: https://docs.camunda.io/docs/components/modeler/web-modeler/play-your-process ,
  https://docs.camunda.io/docs/next/components/hub/workspace/modeler/validation/test-your-process/
- Trigger.dev waits and tokens: https://trigger.dev/launchweek/2/trigger-v4-ga ,
  https://trigger.dev/docs/mcp-remote-tools
- Temporal time skipping: https://github.com/temporalio/cli/releases ,
  https://github.com/temporalio/temporal/issues/13339 , https://github.com/temporalio/sdk-python/issues/2289
- Convex "Act as a user": https://docs.convex.dev/dashboard/deployments/functions ,
  https://stack.convex.dev/testing-authenticated-functions-from-the-dashboard
- Supabase policies in the SQL editor: https://www.guardlayer.io/blog/supabase-auth-uid-null-rls ,
  https://supabasesignal.com/guides/supabase-rls
- Step Functions Local: https://docs.aws.amazon.com/step-functions/latest/dg/sfn-local-test-sm-exec.html
- Inngest dev server and MCP: https://www.inngest.com/docs/ai-dev-tools/mcp ,
  https://www.inngest.com/docs/getting-started
- ServiceNow impersonation: https://servicenow.github.io/sdk/guides/atf-guide ,
  https://www.servicenow.com/community/developer-forum/what-is-the-role-of-the-quot-impersonate-user-quot/m-p/2367534
- Val Town winding down: https://blog.val.town/winding-down
- Gleam tour: https://gleam.run/news/gleams-new-interactive-language-tour/ ,
  https://ntietz.com/blog/first-impressions-of-gleam/ , https://news.ycombinator.com/item?id=39590489
- Durable execution in a browser (community toy only):
  https://mohitkarekar.com/posts/2026/we-have-durable-execution-at-home-in-the-browser/
- Encore local dashboard: https://encore.dev/docs/ts/observability/dev-dash ,
  https://aicoolies.com/reviews/encore-review
- Storybook in State of JS: https://2025.stateofjs.com/en-US/libraries/ ,
  https://2026.stateofjs.com/en-US/libraries/
- Developer onboarding figures (vendor blogs, no primary study):
  https://business.daily.dev/resources/api-marketing-how-to-grow-developer-platform/
