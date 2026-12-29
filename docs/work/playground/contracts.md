---
description: what two or more phases of the playground task share — the two protocols, a panel module's shape, the toolchain entries, folders and shared files, each with the phase that owns it — read before building any phase after P0, and before asking for a contract change
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, contracts, plan]
---

# Playground: shared contracts

Meaning is fixed here; the owning phase writes the TypeScript, in the named module, and every
other phase imports it from there. Until the owner merges, a consumer stubs the shape below. A
change is asked of the lead. Source of each shape: `reports/p0.md` and the spike named.

## 1. Folders and shared files

| Surface | Owner | Others |
| --- | --- | --- |
| `src/playground/protocol/` (both protocols, as types only) | P1c | import |
| `src/playground/session/`, `src/playground/runner/` | P1c | P4b adds `session/record/` |
| `src/playground/testing/` (the recording `base` and `session`) | P1c | import |
| `dependency-layers.mjs`, package exports, `tsconfig.declarations.json` | P1a | add own lines |
| `playground/` workspace: package, tsconfig, bundler, test setup, root wiring | P1d | add own folders |
| `playground/kit/`, `playground/frame/`, `playground/panels/` | P2a | import |
| `playground/web/` (workers, Monaco, `createPlayground`) | P2c | — |
| `src/cli/commands/dev/` (server, watch, panel bundling) | P2b | — |
| `examples/orm/library/host/` | P3 | — |
| `definition/` debug information, `codegen/` hooks | P4a | P4b reads the stream |

- The playground layer sits below `cli` and above `hosting`, `live`, `runtime`, `project` and
  `editor/language-service`. The workspace imports the package by its exports only.
- Package exports: `/compiler`, `/language-service`, `/interface` (P1a); `/playground` (the
  session and runner), `/playground/testing` (P1c); `/playground/kit` is the workspace's (P2a).

## 2. Session ↔ runner (owner P1c; spike 1, `research/spike-patches/spike-1-protocol.ts.txt`)

Program values cross as canonical JSON text. The session asks, numbered; the runner tells.

| Ask | Meaning |
| --- | --- |
| `load { program, hosts, now }` | the built module and each host module's address; answered by `loaded` |
| `start { name, function, arguments }` | start `main` or a start, under a name |
| `call { id, context, function, arguments }` | call into a running context |
| `settle { call, outcome }` | **the only way an answer reaches the program**, a module's or a person's |
| `fire { instance, at, now }` | let one context's timers of one instant through |
| `time { now }` | move the clock |
| `serve` | keep contexts running with no live code of the program's |
| `command { standIn, command, id }` | a panel's command; answered by `commanded { id, result }` |
| `ping` | answered `pong` at once; no answer means the thread is busy |

| Told | Meaning |
| --- | --- |
| `loaded { standIns, unanswered, refusals }` | panels and summaries; sync externs nobody implements; `connect`s that threw |
| `published`, `needsPerson`, `commanded` | a stand-in's state, its wait for the person, a command's answer |
| `called { call, key, arguments, instance, delegatedBy, line, function, waits }` | an external call; `delegatedBy` and the line come from the job link (§5) |
| `described { call, words }`, `held { call }`, `withdrawn { call }` | a stand-in's words; a call left for the person; a call nobody waits for any more |
| `answered { call, outcome }` | a module's result, **not yet let through**: the session settles it |
| `committed { instance, parent, own, state, waits }` | a save; `own: false` is bookkeeping |
| `waiting { instance, live, waits }` | where a context or live code waits: kind, since, until, line |
| `logged`, `panicked { instance, message, line }`, `ended { start, end }` | logs; a context's panic; a start's result |
| `recorded { stream, events }` | the statement record (§4) |
| `quiet { after, timers, running }` | nothing is ready; `after` is the last ask applied |

- An outcome is a value, the expected failure (a value of the call's `Err`), or a crash.
- "Nothing else can happen" is: `quiet.after` is the last ask sent, no call open, no stand-in
  needing the person. Only then may play move the clock.
- A runner is `{ send, receive, kill }`; P2b gives one over a worker thread, P2c over a web
  worker. Host modules reach it as addresses (a `blob:` address does not load in a thread).

## 3. Page ↔ session (owner P1c; transports P2b and P2c; spike 2)

- First message `hello { session, resumed }`. `resumed: false` drops what the page holds.
- Events are numbered `<session>:<n>`; a stream is reopened with `after`. A command carries the
  session; a wrong one is refused (409 locally).
- Local transport: one HTTP server on 127.0.0.1, the token first in the path, events as a
  stream, commands as posts. Web transport: the worker's messages. The page side of both is one
  `connect(transport)` in `playground/frame/`, P2a's; P2b and P2c each write a transport only.
- The language server speaks on a channel of its own. In the web a build is asked with the
  document version it is of, so it is ordered against edits in flight.

| Command | Meaning |
| --- | --- |
| `start`, `call` | as the runner's, by name |
| `answer { call, outcome }` | a person's answer to a held call |
| `play`, `pause`, `step` | pacing; `step` while playing pauses first |
| `clock { by \| to \| timer }` | move the clock by hand |
| `stop`, `takeBuild`, `tryAgain` | kill the runner; switch to the offered build; a new runner after a refused start |
| `standIn { id, command }` | to a host half; answered |
| `steps { stream, from, to }`, `variables { stream, at }` | the record (§4); stubbed with fixtures until P4b |

| Event | Carries |
| --- | --- |
| `build` | number, diagnostics, interface, offered or taken, stale |
| `run` | none, playing, paused or ended (how), build, busy since |
| `next` | what one step would let through, and the held queue |
| `context`, `wait`, `save` | name, parent, state; kind, since, until, line, the panel it belongs to; line |
| `call` | state (open; answered, held; done), key, arguments, answer, asked, answered, answerer (kind and words), context, line |
| `clock`, `timer` | the time; a timer due, or due and held |
| `log` | level, text, fields, context, line |
| `standIn` | id, package and version, panels, published state, needs the person, failed with its error |
| `record` | a stream's span of step numbers, and that earlier ones were dropped |

## 4. The statement record (owner P4a for the events, P4b for the stream; spike 5)

- One stream per (instance, durable or live): a ring of events with a folded state at both ends
  (stack, variables, step number), so a dropped start never loses the present.
- Events: `statement { line, changed }`, `call { function, inputs, library }`,
  `return { value }`, `restored` (drop what follows the last save).
- A value is cut at a size and marked; a context, call or timer is a reference by id.
- Definition: a `statement` instruction, and `variables: { name, register }[]` on entries of the
  person's code only; a recording build gives each register one name.

## 5. Toolchain entries (spikes 1, 3, 4)

| Entry | Owner | Used by |
| --- | --- | --- |
| A program from texts, built from the language service's workspace | P1a | P1c, P2b, P2c |
| `serveLanguage(connection, projectsOf)`, `servedProjects(root, { files, sideRunner })`, `memoryFiles(texts)`; ranged edits accepted | P1a | P2c |
| Hosts composition below the CLI: addresses in; externs, playgrounds and problems out, as data | P1a | P1c, `ista run` |
| `Driving.admit`, one world per run, `timers()`, `fireOf()` | P1b | P1c |
| `HostReports.committed`, waits, a context's parent; line and function on calls, logs, waits | P1b | P1c |
| The job link: a delegated call tied to its `delegate` by (context, job number) | P1b | P1c, P4b |
| An interface build of every exportable public constant | P1b | P1c, P3 |
| Highlighted spans of a source text (`highlight()`, existing) | — | P2b |

## 6. A panel module (owner P2a; loading P2b and P2c; spike 2)

- Default export `Panel({ session })`; optional `report(session)`; `design.md` §4.2 is the
  `session`. `session.send(command)` returns a promise of the answer.
- React and the kit are shared, never bundled into a panel: locally by an import map the page
  build writes, in the web by one build graph. `ista dev` bundles each panel with rolldown,
  React and the kit external.
- One stylesheet: the page build writes out its class names; `ista dev` builds Tailwind once
  over the page's and the panels' classes.
- `LoadPanel(id, attempt)` gives the module; the frame shows it after the stylesheet. A panel
  that throws is loaded again with the next `attempt`.
- The built page ships in the package under `dist/playground/`; `ista dev` serves it from there.
