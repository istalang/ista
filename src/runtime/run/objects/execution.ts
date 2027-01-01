/**
 * An execution runs one async call on its frame record (docs/arch/codegen.md, executions.ts): its
 * handle is the call's (`_Call`, §16), and its future what the call gives.
 */

import type { Label } from '../../../definition/operands.ts';
import type { Value } from '../../../definition/values/values.ts';
import type { JobRan } from '../../observer/runs.ts';
import type { Instance } from '../instances/instances.ts';
import { Future } from './future.ts';
import { RunObject } from './run-object.ts';
import { TransientScope } from './transient-scope.ts';

export class Execution extends RunObject {
  frame!: Frame;
  readonly future: Future;
  /** The instance it runs in. */
  readonly instance: Instance;
  /** Whether it has returned or stopped. */
  ended: boolean;
  /** Whether it waits at a `park`, its frame saved. */
  parked: boolean;
  /** What it was called with, its closure among them, which it holds until it ends. */
  given: readonly Value[] = [];
  /**
   * The futures its wait's cases are registered on through their chains, which it holds until that
   * wait is let go of (§16, prelude.ista `_awaiting`): a trace names it as awaiting each (§12).
   */
  awaiting: Value[] = [];
  /**
   * The delegated job it began running, a job loop's call (runtime.ista `_runJob`): what it
   * starts from then on runs that job (`startedIn`). Never an instance's, so no snapshot's.
   */
  job: JobRan | undefined;
  /**
   * The job whose code started it (executions.ts `start`), which it runs wherever it resumes,
   * awaited or only kept. Never an instance's, so no snapshot's.
   */
  startedIn: JobRan | undefined;
  /**
   * The job it delegated and awaits the result of, by its number in the instance (runtime.ista
   * `_decoded`): what its wait is told as (executions/waits.ts). A snapshot keeps it, the wait outliving a segment.
   */
  awaitsJob: number | undefined;
  /** The transients' cells its code sees (§7.1): those visible where it started, then its calls'. */
  transients = new TransientScope();

  /** A call's handle, which `currentCall` gives out again, ends with its call, not its holders. */

  constructor(id: number, futureId: number, instance: Instance) {
    super(id, false);
    this.future = new Future(futureId, this);
    this.instance = instance;
    this.ended = false;
    this.parked = false;
  }
}

/** A frame record (definition/instructions/suspension.ts): an async entry's, parked or running. */
export interface Frame {
  readonly function: number;
  /** The label of the `park` it stands at; none before it first parks. */
  parkedAt: Label | undefined;
  registers: (Value | undefined)[];
  readonly closure: Value | undefined;
  decision: Value | undefined;
  readonly execution: Execution;
  stopping: boolean;
}
