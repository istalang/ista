/**
 * Binding each extern of a program to its native as the program loads (ir-first design, decision
 * 10, the host binding): a program naming an extern no native implements is refused before any of
 * it runs. That is a fact of the program and the natives alone, found once for each pair.
 *
 * - A native takes its arguments as values; one the extern takes by `&` is a reference, whose
 *   changes it makes through its context (`changes`): in place where the value is unique, else in
 *   a copy that takes its place (holders/lifetimes/index.ts).
 * - What a native gives lands in the call's register, which owns it, so its result is adopted
 *   (holders/lifetimes/): a native gives back a part of its argument as readily as a value it made.
 * - **What a native removes** from a collection through `changes` is handed to its call: its result
 *   takes the collection's holder over where it holds the value (`pop` giving the element it took),
 *   and the rest is let go of as the native returns. So the runtime knows a native hands over what
 *   it removed by watching it remove it, with no claim to trust.
 * - The context is built once per extern, as it is first called: what the call is and the
 *   program's types, over the run's capabilities (capabilities.ts), built once. A run binds every
 *   extern as it loads, and calls few of them.
 */

import type { RunExtern, RunTables } from '../../definition/run/run-tables.ts';
import {
  type ExternSignature,
  externSignatureOf,
  type SharedSignature,
} from '../../definition/tables/extern-signature.ts';
import { rebindsFunctions } from '../../definition/tables/index.ts';
import type { TypeReference } from '../../definition/tables/types.ts';
import { mapValueOf } from '../../definition/values/kinds.ts';
import type { ClosureOf, CompositeValue, Value } from '../../definition/values/values.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { Clock } from '../clock.ts';
import type { LogRecord } from '../instance-state.ts';
import { costOf, elementsIn } from '../natives/costs.ts';
import type {
  FullNativeContext,
  Native,
  NativeCapabilities,
  Natives,
  ValueChanges,
} from '../natives/index.ts';
import type { RunObserver } from '../observer/observer.ts';
import type { JobRan } from '../observer/runs.ts';
import { Refusal } from '../refusal.ts';
import { capabilitiesOf } from './capabilities.ts';
import type { Recorder } from './compiled/recording/recorder.ts';
import type { Recording } from './compiled/recording/recording.ts';
import { CallRefused } from './executions/refused-calls.ts';
import type { HolderTestMode } from './holders/lifetimes/index.ts';
import type { Instance } from './instances/instances.ts';
import type { World } from './instances/world.ts';
import type { Reference } from './objects/reference.ts';
import type { Run } from './run.ts';

/** What a run is made with beside its program: its natives, clock, seed, instance, world and logs. */
export interface RunSeams {
  readonly natives: Natives;
  readonly clock: Clock;
  readonly seed: Uint8Array;
  /** The instance the run is (§17.1). */
  readonly instance: Instance;
  /** The instances beside it. */
  readonly world: World;
  readonly log: (record: LogRecord) => void;
  /** The program's version, its identity, which `runtime.version()` gives (§17.1). */
  readonly version: string;
  /** The fuel units each step may spend (§14, *Budgets*); unlimited without. */
  readonly fuel?: number | undefined;
  /** Set for a build's side run, which refuses some calls (executions/refused-calls.ts). */
  readonly buildTime?: true | undefined;
  /** The host watching it (observer/observer.ts); none for a host that watches nothing. */
  readonly observer?: RunObserver | undefined;
  /** Called as it prints a trace (compiled/traces/traces.ts); nobody asks, without. */
  readonly traced?: (() => void) | undefined;
  /** The stream a recording build's run tells its record into, where somebody listens to it. */
  readonly recording?: Recording | undefined;
  /** The stream of a job the run serves (observer/runs.ts `JobRan`), where somebody listens to it. */
  readonly jobRecording?: ((job: JobRan) => Recording | undefined) | undefined;
  /** What a test asks of its holders (`HolderTestMode`); nothing, outside a test. */
  readonly holderTestMode?: HolderTestMode | undefined;
}

type Entry = (...parameters: never[]) => unknown;

/** The programs found to have a native for every extern, by the natives found to implement them. */
const implemented = new WeakMap<Natives, WeakSet<RunTables>>();

/** Refuses `tables` where `natives` lacks one of their externs; once for each pair. */
function requireImplemented(tables: RunTables, natives: Natives): void {
  const programs = memo(implemented, natives, () => new WeakSet<RunTables>());
  if (!programs.has(tables)) {
    requireNatives(tables.functions, natives);
    programs.add(tables);
  }
}

/**
 * The native of each extern of `run`'s program, by its index and the signature compiled code binds
 * it with; refuses a missing one.
 */
export function bindNatives(
  run: Run,
  binding: RunSeams,
): (index: number, signature: ExternSignature) => Entry {
  const { tables } = run;
  const { functions } = tables;
  const { buildTime = false } = binding;
  // A build's side run has no native of a host's extern, each refused where it is called.
  if (!buildTime) {
    requireImplemented(tables, binding.natives);
  }
  const capabilities = capabilitiesOf(run, binding);
  return (index, signature) => {
    const { key, notCompileTime = false } = functions[index] as RunExtern;
    const bound = buildTime && notCompileTime ? undefined : binding.natives[key];
    const unrecorded = (bound ?? refusedCallOf(() => run.traces.nameOf(index, key))) as Native;
    const { walks = [], makes = false } = costOf(unrecorded) ?? {};
    let current: Call = { passed: [], removed: [] };
    let context: FullNativeContext | undefined;
    const references = signature.parameters.flatMap((parameter, at) =>
      parameter.kind === 'reference' ? [at] : [],
    );
    const rebindable = rebindsFunctions(run.tables.purpose);
    const { fuel, recorder } = run;
    // Chosen as it is bound, so a call of a run nobody listens to asks nothing of a recorder.
    const native = recorder === undefined ? unrecorded : recorded(unrecorded, recorder, index);
    return ((...given: Value[]) => {
      if (rebindable && !run.slots.startsHere(index)) {
        const answer = run.slots.rebound(index, given);
        if (answer !== run.signals.notRebound) {
          return answer;
        }
      }
      const outer = current;
      current = { passed: given, removed: [] };
      // A native reads what a `&` argument refers to, and changes it through `changes`.
      const values =
        references.length === 0
          ? given
          : given.map((value, at) =>
              references.includes(at) ? run.places.deref(value as unknown as Reference) : value,
            );
      // A native's call spends a unit, as an entry's start does, and what it declared it walks
      // before it walks it (natives/costs.ts).
      fuel.spend(walks.reduce((units, at) => units + elementsIn(values[at]), 1));
      context ??= contextOf(run, run.traces.nameOf(index, key), signature, {
        binding,
        capabilities,
        call: () => current,
      });
      try {
        const result = native(values, context);
        if (makes) {
          fuel.spend(elementsIn(result));
        }
        // What it built spends as it enters the run, whatever the native (`adoptBuilt`).
        return run.lifetimes.adoptBuilt(result, current.removed);
      } finally {
        current = outer;
      }
    }) as Entry;
  };
}

/** `native`, extern `index`'s, its calls told `recorder`. */
function recorded(native: Native, recorder: Recorder, index: number): Native {
  return (values, context) => {
    const told = recorder.native(index, values);
    return recorder.leave(told, native(values, context));
  };
}

/** What an extern a build's side run refuses is bound to there: one marked so, or a host's. */
function refusedCallOf(nameOf: () => string): Native {
  return () => {
    throw new CallRefused(nameOf());
  };
}

/** A native's call in progress: what it was passed, and what it removed from a collection so far. */
interface Call {
  readonly passed: readonly Value[];
  readonly removed: Value[];
}

/** The context the native named `name` runs in: its own call, and the run's capabilities. */
function contextOf(
  run: Run,
  name: string,
  signature: ExternSignature,
  {
    binding,
    capabilities,
    call,
  }: {
    readonly binding: Pick<RunSeams, 'clock' | 'version'>;
    readonly capabilities: NativeCapabilities;
    readonly call: () => Call;
  },
): FullNativeContext {
  return {
    ...capabilities,
    name,
    resultType: signature.result.kind === 'named' ? signature.result.type : undefined,
    signature,
    types: run.tables.types,
    values: run.values,
    get by() {
      return run.instance.named;
    },
    version: binding.version,
    now: () => binding.clock.now(),
    changes: (position) => {
      if (signature.parameters[position]?.kind !== 'reference') {
        return unreachable(`${name} changes parameter ${position}, which is no reference.`);
      }
      const now = call();
      return changesOf(run, now.passed[position] as unknown as Reference, now.removed);
    },
    spend: run.fuel.spend,
    trace: () => run.traces.here(),
    callerTrace: () => run.traces.callerHere(),
    site: () => run.traces.site(),
    authorSite: () => run.traces.authorSite(),
  };
}

/**
 * The changes a native makes through `reference` to the array or map at its place: every value on
 * the way to it made its own first (`Lifetimes.opened`); items it adds held before it changes, so
 * one read from the very place it changes (`xs.push(xs)`) is the value
 * as it was; those it removes handed to its call (`removed`), each still held by the holder the
 * collection had of it.
 */
function changesOf(run: Run, reference: Reference, removed: Value[]): ValueChanges {
  const unique = (): CompositeValue => run.places.opened(reference);
  const kept = (items: readonly Value[]) => {
    for (const item of items) {
      run.lifetimes.hold(item);
    }
  };
  const released = (items: readonly (Value | undefined)[]) => {
    for (const item of items) {
      if (item !== undefined) {
        removed.push(item);
      }
    }
  };
  const elements = () => (unique() as { elements: Value[] }).elements;
  // Fuel (§14, *Budgets*): a unit per item added, and per item a splice moves to make room or close up.
  const { spend } = run.fuel;
  return {
    push: (items) => {
      spend(items.length);
      kept(items);
      elements().push(...items);
    },
    pop: () => {
      const popped = elements().pop();
      released([popped]);
      return popped;
    },
    splice: (start, count, items) => {
      const changed = elements();
      spend(items.length + (count === items.length ? 0 : changed.length - start));
      kept(items);
      released(changed.splice(start, count, ...items));
    },
    setEntry: (key, value) => {
      kept([key, value]);
      const replaced = run.values.setEntryInPlace(unique() as never, key, value);
      released(replaced === undefined ? [] : [replaced[0], replaced[1]]);
    },
    deleteEntry: (key) => {
      const map = mapValueOf(unique());
      spend(map.entries.length);
      const deleted = run.values.deleteEntryInPlace(map, key);
      released(deleted === undefined ? [] : [deleted[0], deleted[1]]);
      return deleted !== undefined;
    },
  };
}

/**
 * Refuses a program whose externs `natives` doesn't all implement, naming those it lacks, before
 * anything of it runs: every runtime binds a program so.
 */
function requireNatives(
  functions: readonly (
    | { readonly kind: 'code' }
    | { readonly kind: 'extern'; readonly key: string }
  )[],
  natives: Natives,
): void {
  const missing = functions.flatMap((entry) =>
    entry.kind === 'extern' && natives[entry.key] === undefined ? [entry.key] : [],
  );
  if (missing.length > 0) {
    throw new Refusal('missingNatives', `No native implements ${missing.join(', ')}.`);
  }
}

/** The type the dictionary the closure a call passes last carries holds at `slot`. */
export type SignatureTypeOf = (closure: ClosureOf<Value>, slot: number) => TypeReference;

/**
 * A native shared by the instances of a generic extern, bound by `bind` once per instance, with
 * `signature` completed by the types of the dictionary the closure its call passes last carries.
 */
export function boundPerInstance(
  bind: (signature: ExternSignature) => Entry,
  signature: SharedSignature,
  typeOf: SignatureTypeOf,
): Entry {
  const bound = new Map<number | undefined, (...given: Value[]) => unknown>();
  return ((...given: Value[]) => {
    const closure = given.pop() as ClosureOf<Value>;
    const native = memo(
      bound,
      closure.dictionary,
      () =>
        bind(externSignatureOf(signature, (slot) => typeOf(closure, slot))) as (
          ...given: Value[]
        ) => unknown,
    );
    return native(...given);
  }) as Entry;
}
