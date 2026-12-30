/**
 * The capabilities a native reaches instances through: the instances it spawns and reads, a live
 * run's contexts (§17.1), and what a test reaches (§18).
 */

import type { FunctionId, TypeId } from '../../definition/table-ids.ts';
import type { Value } from '../../definition/values/values.ts';
import type { Inspection, Site, SpawnOptions } from '../instance-state.ts';

/** Whose code a context call runs: the program's own, or the job server's (§14). */
export type CallMaker = 'program' | 'jobs';

/** What a test waits for of an instance (§18): its being idle, or its reaching a waypoint. */
export type TestWatch =
  | { readonly kind: 'idle' }
  | { readonly kind: 'waypoint'; readonly label: string };

/** The instances the running one spawns and waits for (§17.1). */
interface NativeInstances {
  /**
   * Spawns the closure `entry`, which takes nothing, as a new instance with `options` once the
   * segment commits, its outcome encoded by the encoder `Instance<T>` type entry `type` names; a
   * handle to it of that type. Every native starting an instance does so here.
   */
  readonly spawn: (entry: Value, type: TypeId, options: SpawnOptions) => Value;
  /** A future that resolves with a `Result` of type entry `result` once `instance` has ended. */
  readonly ended: (instance: string) => Value;
}

/**
 * A call into a context as code makes it: the context's key, the closure it calls, which takes
 * nothing, and who makes it.
 */
export interface ContextCall {
  readonly key: string;
  readonly call: Value;
  readonly maker: CallMaker;
}

/**
 * A delegated job (§14), by its stable key: the instance that delegated it and its number there.
 * It ties what the job does as live code, in the run serving it, to the `delegate` that asked and
 * to the wait on its result (run/executions/waits.ts).
 */
export interface JobLink {
  readonly instance: string;
  readonly job: number;
}

/** A job an instance delegated in a segment it committed, and where its `delegate` stood. */
export interface Delegation extends JobLink {
  /** For a host that asks (host/binding.ts `HostBinding.sited`). */
  readonly site: Site | undefined;
  /** Where the author's code stood that led to it (`HostCall.authorSite`), for the same host. */
  readonly authorSite: Site | undefined;
}

/**
 * The contexts live code runs ista code in (§17.1): instances named by key, in the host's store,
 * run by the runtimes the live run opens over it while it runs. Only a live run has them; the call
 * rule keeps ista code from these natives (proposal 8, Rule 2).
 */
export interface NativeContexts {
  /** The host's store, a value of the extern type entry `type`. */
  readonly hostStore: (type: TypeId) => Value;
  /**
   * A live future resolving with a runtime over `store`, a resource of the extern type entry
   * `type`: opening the first resumes the work persisted there, which runs while a runtime is open,
   * and resolves once what it had due by then ran; disposing it closes it, so it serves no jobs any
   * more.
   */
  readonly open: (store: Value, type: TypeId) => Value;
  /**
   * Makes `call` into its context of `runtime`, made if new: a live future resolving with how it
   * ended (`instanceEnding`): what it gave, or the context's panic.
   */
  readonly call: (runtime: Value, call: ContextCall) => Value;
  /**
   * A live future resolving with the names of the instances `runtime` serves the jobs of, once
   * they are more than `known`: every instance it drives while it is the earliest open runtime.
   */
  readonly served: (runtime: Value, known: number) => Value;
  /** The program's job server (§14) as a function value; undefined in a program with no jobs. */
  readonly jobServer: () => Value | undefined;
  /**
   * Has the calling job loop's call begin running `job` (runtime.ista `_runJob`), so what it calls
   * of the host says whose job it is (host/boundary/host-natives.ts `HostCall.job`).
   */
  readonly jobBegan: (job: JobLink) => void;
  /** Tells the host, as the segment commits, that the calling instance delegated job `job`. */
  readonly delegated: (job: number) => void;
}

/**
 * What a test reaches through the `testing` module (§18): the run's function slots, which the
 * testing library makes its mocks of, waits on the instances a test spawns, and host values equal
 * to no other. A read of another instance's last commit that only the runtime running a test can
 * answer (runtime/testing/) panics anywhere else.
 */
interface NativeTesting {
  /**
   * Binds `bound` to entry `target`, whose calls run it until unbound (run/instances/slots.ts); its
   * id.
   */
  readonly bind: (target: FunctionId, bound: Value) => number;
  /** Unbinds the binding `binding`. */
  readonly unbind: (binding: number) => void;
  /** Where `instance` stands and waits, as its last commit says; undefined before its first. */
  readonly inspect: (instance: string) => Inspection | undefined;
  /** A future that resolves once `instance` is idle, or waits at a waypoint. */
  readonly watch: (instance: string, until: TestWatch) => Value;
  /** A value of the host type entry `type` equal to no other, held as its host holds one. */
  readonly handle: (type: TypeId) => Value;
}

export interface WithInstances {
  readonly instances: NativeInstances;
}
export interface WithTesting {
  readonly testing: NativeTesting;
}

export interface WithContexts {
  readonly contexts: NativeContexts;
}
