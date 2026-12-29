---
description: what Ista and the compiled program offer a tool that discovers processes, views, inboxes, roles and tables from code — annotations, traits, marker types, conventions and registration values compared on real cost, with probes run on small programs and on examples/hosted-app and examples/orm; read before choosing the playground's discovery mechanism
status: active
last_updated: 2026-12-29
tags: [playground, research, discovery, annotations, traits, interface, reflection]
---

# Code-first discovery: what exists

Paths are from the repo root. **Probe** marks what was run (HEAD `0960a86ece`, builds with the `dist/` present); the rest is read from spec or source. "Not found" means searched and absent.

## 0. The short answer

- A host-readable manifest already exists: `ista build --interface <file>` (spec §17.3; `src/definition/formats/interface.ts`). It holds starts, externs, JSON Schemas, annotations of structs/enums/fields, and chosen constants' values. No playground should invent a second one.
- An explicit **registration constant** works end to end today: functions in it come out as start keys, and those functions are kept as starts. Probe: hosted-app's `App` value, moved to a top-level `const` and exported by `--const app`, gave its pages, services, schedules and roles with callable keys (section 6).
- **Annotations** are user-definable, typed and carry values, but those on **functions** reach neither the interface nor code. That is the main gap for `@Process` on a function.
- **Traits** can be asked by the checker, not by any built artifact. No API enumerates implementers.
- **Views** (hosted-app's `fn(P) using ViewSetup -> Node<E>`) are not startable, so they are in no artifact and an exported constant naming one is refused (probe).

## 1. Annotations and docstrings

### What the language has

Spec §5.5 (`docs/spec/05-declarations/05-annotations.md`).

- "Annotations are ordinary structs. Any struct can be used as one, so libraries and tools declare their own." They carry any constant expression as fields, may be generic (`@References<Customer, "id">`), and are type-checked.
- `@Keeps`: not found. The nearest are the std-only `Holds`, `HoldsAlive`, `Takes`, `Sends`, `UnboundedSize`.
- Known to the toolchain (`known`, `src/compiler/checker/surface/declared/annotations/checked-annotation.ts`): `JsonName`, `JsonSkip`, `JsonBigInt`, `Waypoint`, `Suite`, `Warn`, `BlocksRelease`, `OnEmpty`, `OnUnmet`, `MustUse`, `NotCompileTime`, the five above, and `TypeName` (answered by the compiler, never written).
- A value holds no `any` type at any depth (5919).
- The same annotation twice on one item is an error.

### Where a user's annotation may stand

`placements.any` (`src/compiler/checker/rules/annotations/placements.ts`): field, function, struct, enum, constant (top-level, `ista const`, extern).
Refused: **enum variant**, trait, shape, type alias, statement, parameter, module.
Probe: `enum Role { Employees, @Label{"HR"} Hr }` gives error 5903 "'@Label' has no meaning on an enum variant". Fields of a variant are allowed.

### Who can read one

| On | Ista code | `--interface` | Definition / built module | Checker |
| --- | --- | --- | --- | --- |
| struct, enum | `annotation<A, S>()`, `annotations<X, S>()` | `annotations`, only for types a listed type mentions | no | `checker.annotations.ofDeclarationOf` |
| field | `annotation<A, S, K>()`, `annotations<X, S, K>()` | same | no | `.ofField` |
| extern fn or constant | no | `externs[].annotations`, if some start reaches it | no | `.of(module, item, place)` |
| top-level constant | no | `constants[k].annotations`, if named by `--const` | no | `.of` |
| **function** | **no** | **no** (`InterfaceStart` has no such field) | no | `.of` |

- Probe: `@Process{"Request leave"}` on a startable `ista async fn` is absent from the interface; `@Page{...}` on an exported constant is present; `@Label` on a struct no start mentions is absent.
- §5.5 allows them on functions "for tools to read", but no shipped output gives a tool that. The gap looks like an omission, not a decision: I found no text ruling it out.
- `docs/arch/definition.md`: "Annotations (§5.5) | none carried: a compiled program holds no annotation". Version 31 of the format dropped them.
- Precedent for finding functions by annotation: `@Suite`. `suitesOf` (`src/compiler/compile.ts`) walks each non-std module's items, asks `checker.annotations.suiteTitleOf`, and lowering writes `purpose.suites`. It is hard-wired to one well-known annotation.

### Docstrings

- §2.3: on modules, functions, structs, enums, traits. "Fields, variants, aliases and constants take none."
- Kept in the syntax tree (`declaration.doc?.value`); not in the interface (probe) or the Definition.
- Tools read them with `describeModule(path, directory)` (`src/documentation/index.ts`, exported as `@istalang/ista/documentation`): per public declaration `kind`, `name`, `declaredIn`, `head` (code as **text**), `doc`, `belongsTo`. No structured types, annotations or traits.
- `documentationOf` falls back to the `#` comments right above, so constants and fields have some documentation in the editor.

## 2. Traits and reflection

### Declaring and meeting one

§8.2: conformance is **structural**. "There are no `impl` blocks." `struct Card implements View` only asserts: "removing one changes no program's meaning".

- A type may therefore meet a trait by accident. Probe: `Quiet`, with a `title(self)` and no `implements`, meets `View` like `Card` does.
- A marker trait requiring nothing is met by everything, so it marks nothing. Requiring an associated type or an oddly named function is the workaround. (Derived markers such as `Sendable` are the compiler's own.)
- `implements` is in the tree, so a tool could take only asserted types, making `implements` mean more to the tool than to the language.
- Traits speak of types, never of functions or constants.

### Enumerating

- "All types implementing `T`": not found as an API, in the checker, the language service (no LSP implementation or workspace-symbol provider) or the Definition.
- It is easy to write over the checker. Probe: for each own struct or enum, `checker.fitOf(nominalType(entity, []), anyOfTrait({ trait, arguments: [] }))`. It answered correctly for `Card` and `Quiet`. Limits: `any(T)` needs an object-safe trait (§8.3), so one with a static requirement needs another query (`traitObjects.memberWitnesses` or `resolution/conformance/`), and generic types need arguments chosen.
- "All functions returning `V`": not found as an API. `checker.resultOf(declaration)` gives the type per function, and starts' result types are structured in the interface (`KeyType`). Aliases are lost: `Node<E>` is an alias of `any(Component<E>)`, so `approval` shows as returning an `any` type.

### Reflection for forms and tables

- **In Ista, at compile time:** `for K in keyof(S)`, `S[K]`, `annotation`, `TypeName`, type `match` (§11.2, §5.5, §4.6). Enough to derive a table or a form from a struct: `tableOf<R>()` in `examples/orm/library/schema/table.ista` does.
  - §5.5: "There is no other reflection."
  - Enum variants: I found no variant loop like the field loop, so a library can't list a role enum's cases (the hosted-app wishlist, "An enum case's ordinal", meets the same lack).
- **In a host:** the interface's JSON Schemas (2020-12), one per direction. Structs give `properties` and `required`; enums give `oneOf` with a `_type` const; optionals `anyOf` null; literal unions `enum`. Enough to auto-render a form for any start's parameters, or a table for a list of structs. Field labels can come from field annotations, keyed by JSON key.
  - Lost, by probe on `struct R { when: Time, amount: Decimal, zeta: Int, alpha: Int }`: `when` and `amount` are both plain `{"type": "string"}`, so a form can't choose a date picker from the schema. A parameter's own `KeyType` stands beside its schema; a nested field's doesn't.
  - Lost: **declaration order**. Properties come out sorted (`alpha, amount, when, zeta`). A form needs an order from elsewhere (an annotation, or the checker).
- **At run time:** the built module's `compiled.tables.types` has struct field names and types and variant names, but no type names (`runType`, "nothing that only another build reads"; probe confirms). The Definition's `typeDefinition` has `name`, called "Labels, not identity". Neither is a public contract.

## 3. What a host gets of a program

### The built module (`@istalang/ista/live`, `src/live/program.ts`)

`LiveProgram`: `starts: readonly string[]` (keys only), `start({ function, arguments, externs, ... })` for live or simple code, and `compiled` for a runtime to deploy. No parameter types; those are in the interface.

### The interface

`ProgramInterface`: `program` (hash), `packages`, `types.{read,write}`, `starts[]`, `externs[]`, `constants`, `annotations`.

- Start: `key, mark (live | ista | null), async, parameters[{name, type, schema}], result, location`.
- Extern: `key, kind (fn | constant), mark, async, module, parameters, result, annotations, location`. This is the list of what a host must provide.
- Constant: `type, schema, value, annotations, locations, held`. `locations` maps each JSON pointer to source, useful for "open in editor".

### Starting and calling

§17.3: the host starts live or simple code as a run, and calls an ista function **into a context**.

`@istalang/ista/host` (`src/hosting/host.ts`) already has the loop a dev server needs: `begin(instance, startKey, args)`, `call(instance, startKey, args)`, `where(instance)`, `retry`, `end`, `frozen()`, `versions()`, `resume()`, plus `report` hooks for logs and panics.

- Inspection is `{ state, waitingAt: [{ waypoint, location }] }` (`src/runtime/instance-state.ts`). No local variables, inbox contents or awaited values.
- Instances are listed by `store.instances()`, by name. The start that began one isn't in `Inspection`, so a playground records it itself.

### What is a start, and why "every start" is too much

By default every non-generic function with JSON-readable parameters and a writable outcome, private and library ones included.

Probe, hosted-app `leave`: **41 starts**, 15 of the app's own `/pkg`, 9 private (`_`-named). The app registers 5 pages and services and 1 schedule. So "each `ista async fn` is a process" isn't usable without a marker.

## 4. Inboxes, awaits, waits

### Language and runtime

| Construct | Where | Note for discovery |
| --- | --- | --- |
| instance, `spawn` | §17.1 | named `<parent>/<n>`; result by `inst.result()` |
| context, `rt.call(key)`, `runtime.once(key)` | §17.1 | addressed by key |
| `Future`, `Resolver`, `await`, `await select` | §15.2, §15.4 | every ista `await` commits |
| `Slot<T>` | §15.1 | the one primitive |
| timers `time.at`, `time.delay` | §19.2 | host sees `until` in the waiting state |
| jobs `runtime.delegate` | §14 | ista code's only way to act outside |
| `@Waypoint{"name"}` | §18 | the only named await; seen in `waitingAt` |
| `ista const` | §7.1 | one value per context: where a findable inbox lives |

Not found as constructs: signal, topic, channel, mailbox, human task. "Durable queues ... aren't part of the language: the host provides its own through extern declarations" (§15.3).

`Inbox<T>` never leaves its instance (not sendable) and has no name or identity a host sees. So "which inboxes exist" has two different answers:

1. **Statically:** top-level `ista const x = Inbox.create<T>()`, or an extern constant of a queue type. The checker finds both. The interface lists neither `ista const`s nor their types.
2. **At run time:** nothing. Pending messages are read only by calling an ista function in the context, e.g. one giving `box.pending()`. That call commits a snapshot (wishlist, "A call that reads an instance without committing").

Human tasks today are a library: hosted-app's `ask(to: Audience, title, view, props, due, remind)` (`examples/hosted-app/ista/appkit/inbox/inbox.ista`), which lists a task through a host extern (`runAt(person, Listing{title, place: Todo(due)})`). Tasks are dynamic, so an extern call is the right way to learn of them, not discovery.

### Std modules (`src/stdlib/std-sources.ts`)

| Module | Offers |
| --- | --- |
| prelude | core types, `spawn`, `Slot`, `Future`, `annotation(s)`, `Waypoint` |
| `time` | `Time`, `Duration`, zones, `now`, `at`, `delay` |
| `json` | codecs, `Json`, `Encodable`, `Decodable`, JSON annotations |
| `lifetimes` | `Holder`, `onExit`, std-only claims about natives |
| `futures` | `first`, `all`, `any`, `race`, `quorum`, `timeout`, `retry` |
| `inbox` | `Inbox<T>`, `Revertible<T>` |
| `rpc` | `Method<P, R>`: typed request and reply within an instance |
| `fanout` | `Bus<M>`: publish and subscribe within an instance |
| `runtime` | `id`, `keyOf`, `commit`, `isolate`, `delegate`, `Runtime.open`, `run`, `once` |
| `strings`, `regex`, `collections`, `math`, `decimal`, `random`, `crypto` | text, linear-time regex, `WeakMap`, numbers, exact decimals, replayed draws, hashes |
| `reactives` | `Graph`, `State`, `Computed`, `ReactiveScope`: the base of hosted-app's views |
| `log` | levelled records with fields, given to the host at commit |
| `testing` | `Suite`, `mock`, fakes, instance inspection; test modules only |
| `package` | manifest and lockfile schema |
| `_endings`, `_attempts`, `_contexts` | internal |

## 5. Compile-time API for a tool

### Pieces

- `loadProject(cwd, paths, { sideRunner, files, previous })` → `program` (`src/project/project.ts`).
- `checkerOf(program, { previous })` → `Checker` (`src/compiler/checker/check.ts`): `bindings.exportsOf`, `parametersOf`, `resultOf`, `markOf`, `fieldsOf`, `variantsOf`, `constantOf`, `annotations`, `fitOf`, `json`.
- `ownItems(program)` (`src/compiler/program/modules.ts`): the items of non-std modules, linked packages included.
- `dataOf(form, checker)` → `ConstantData`: a constant's or an annotation's value as plain data (functions and decimals are `opaque`).
- `compileProgram(program, root, { starts, describe: { constants }, release })`: what `ista build` calls.
- `Workspace` (`src/editor/language-service/workspace.ts`): open texts over disk, incremental. The outline (`symbolsOf`) is syntax only.

### Could a dev server produce a manifest this way?

Yes. Probe: about 40 lines over the checker listed every own declaration with its annotations' types and values, the traits it meets, its result type and its docstring, for the small app, `leave` and the ORM shop.

Time, in process, from sources with no build step (one run, this machine):

| App | First check | Recheck after an edit | Compile + interface description, recheck |
| --- | --- | --- | --- |
| small (1 file) | 0.7 s | ~45 ms | ~40 ms |
| `leave` (with appkit, uikit) | 4.5 s | ~0.3–0.5 s | ~1.5–1.7 s |

(The "edit" appended a function to one leaf module.) The CLI, cold, took about 7 s for `leave`, so a dev server should keep the process.

### What stands in the way

None of this is exported. `package.json` `exports` has `runtime, stdlib, formatter, documentation, live, host, binding, store, clock, json, failure-messages, externs, refusal`. No compiler, project or checker, and not even `ProgramInterface`'s type. A playground outside `src/` can use only the CLI and those entries. One inside `src/` needs a layer in `dependency-layers.mjs`; `documentation` is the closest model.

## 6. Mechanisms compared

Principle: built in Ista over existing constructs, no new builtins.

### A. Registration constant (works today)

`const app = App{...}` of a library's struct, read by `--const app`.

Probe on hosted-app `leave`, two edits: the value moved from `init`'s body to a top-level const, and `toString` added for `Role`. The interface then held:

```json
"pages": {"leave": {"title": "Leave", "who": {"_type": "Roles", "roles": [{"_type": "Employees"}]},
          "run": "/pkg/request/home.home(/lib/contract/people.Viewer)"}, ...}
```

- For: typed by the library, all in one place, roles and titles together, functions as callable keys, source locations per part.
- Against: must be kept in step with the code; the constant's name must be known (or found by type, which needs the checker).
- Limits met: a map key must cross as text, so `Map<Role, String>` needs a `toString` ("this part can't be written as JSON"); a non-startable function is refused ("needs a start key"), which rules out view functions.
- Needs added: nothing. Optional: `--const` by type.

A lighter form is **one constant per thing**, beside its code: `const requestLeave = Process{title: ..., run: ...}`. Local like an annotation, typed like a registration. It needs a way to find constants by type, a small extension of `exportedConstants` (`.../program-interface/description.ts`), which now matches by name.

### B. Annotations

- On structs, enums and fields: work today, in Ista and in the interface. Right for tables (the ORM does this) and field labels.
- On functions (`@Process{title: ...}`): declarable today, unreadable outside the checker. Needs an `annotations` field on `InterfaceStart`, described by the existing `describedAnnotations` as externs' are. A small toolchain change, no language change. The interface format is versioned.
- On view functions: not starts, so even that change doesn't list them.
- On role cases: refused. Needs a placement and an interface place for variants' own annotations (`variants` holds only fields' now), so a language change.

### C. Traits

- `trait View`, `trait Table` in plain Ista: yes. Recognition needs the checker, or a new interface section such as `implements`.
- Structural conformance gives accidental matches, and a function-shaped view or process isn't a type, so it would have to become a struct.
- Useful inside a registration: `Array<any(AnyTable)>` is how `Schema.of` takes tables of different row types, and the interface's `held` then names each part's type (probe).

### D. Marker types

- By a start's parameter or result type (`-> Page`): the interface has them structured, so a host can filter `starts` today. Aliases are gone, so the marker must be a struct or enum.
- By a constant's type (`TableOf<R>`, `Inbox<T>`): needs the checker or `--const` by type.

### E. Names and folders

- A key holds the module path, so `/pkg/views/...` can be filtered with no work. Not checked by the compiler, breaks silently on a rename or a move, and carries no title, role or icon.

### By what is to be discovered

| Thing | Best supported today | Missing |
| --- | --- | --- |
| processes | A, by start key | function annotations in the interface, for B |
| forms for their input | the start's parameter schema; labels by a field annotation | field order, nested fields' declared types |
| views | none in an artifact; the checker sees the function | a startable wrapper per view (in Ista: takes the props, mounts, gives the drawing; an idea, not tried), or the checker |
| inboxes | the checker, for `ista const` | identity and contents at run time, by the library |
| human tasks | the library's extern calls | nothing |
| roles | the enum's schema for names; A for titles | annotations on variants, for B |
| tables | `@Table` on row structs a start mentions | see Q1; tables no start's types mention |

## 7. Quality issues

| # | Issue | Evidence |
| --- | --- | --- |
| Q1 | A constant with a `Json`-typed part can't be exported: "this part needs a JSON form, which a union has only as an optional or as literals". `Json` has a codec, and §17.3 refuses only "a part of a union no codec writes", so this looks like a bug. It blocks exporting the ORM's `schema` and each `tableOf` constant, whose `TableColumn.default` is a `Json` | probe: `struct A { default: Json = none }`, `const one = A{}`; the `member` case of `constant-export.ts` asks `tellsMembersApart` before looking for a codec |
| Q2 | Annotations on functions are allowed "for tools to read" and no tool can | section 1 |
| Q3 | `ProgramInterface` and `interfaceFormat` aren't exported, so each host retypes the JSON. Filed earlier in `docs/work/done/hosted-app/research/runtime-host-capabilities.md`, still so | `package.json` |
| Q4 | Private and library-internal functions are starts by default, so a playground listing them lets a person call `_retire` | section 3 |
| Q5 | hosted-app registers by running code (`_register` calls externs), so nothing is known until the app starts, though the same value works as a constant | `appkit/app/app.ista`, probe in 6A |
| Q6 | The interface lists annotations only of types some start, extern or exported constant mentions; an app's unreferenced tables vanish without a word | probe: `Orphan` |
| Q7 | Schemas drop field order and nested declared types, which auto-made forms and tables need | section 2 |
| Q8 | A build error leaves no interface, so a dev server must keep the last good manifest while code is broken. The checker still answers then | `src/cli/commands/build.ts`, "Nothing is written unless ..." |

## 8. Not checked

- Timings are single runs, not a benchmark.
- Whether function annotations were left out of starts on purpose: no recorded decision found, though I did not read every done plan.
- Traits with static requirements were not probed.
