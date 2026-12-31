/**
 * What a run did since its instance last committed, for the commit an observer hears
 * (observer/observer.ts `Commit`): whether the program's own work ran, and what the calls into the
 * instance did. A run has one only with an observer, so no other host pays for a count.
 *
 * - **The program's own work** is a call into the instance no job loop made, or a call of its own
 *   packages' code resumed, its author's or a library's. A segment with none is the runtime's
 *   bookkeeping (a job loop's), or the std's own step under the program's wait. A plain function of
 *   the program's is counted by the call into the instance that reached it.
 * - **What the calls did:** each that began, by its function, and each that returned, its value
 *   shown as the run's record shows one, taken as it returns, while it is held.
 * - **Which invocations are told is the invocation's to say** (instances/invocations.ts `isCall`).
 *   Not a set of those told begun, which a run read back would have to be given again: a call begun
 *   in one run returns in the run read back since, and that run tells it.
 * - Kept by the run, so a segment run again tells its own.
 */

import { entryPath } from '../../../definition/run/entry-paths.ts';
import type { RunTables } from '../../../definition/run/run-tables.ts';
import type { Value } from '../../../definition/values/values.ts';
import { isOfStd } from '../../../foundation/language/names/code-owner.ts';
import type { CallRan } from '../../observer/calls-ran.ts';
import type { RunObserver } from '../../observer/observer.ts';
import type { Shown } from '../../observer/record.ts';
import type { Run } from '../run.ts';
import { type Invocation, isCall } from './invocations.ts';

/**
 * Whether entry `index` of `program` is code of the program's own packages, its author's or a
 * library's, built code included: any code but the std's, which is the language's and its
 * runtime's own.
 */
function isProgramCode(program: Pick<RunTables, 'functions' | 'modules'>, index: number): boolean {
  return program.functions[index]?.kind === 'code' && !isOfStd(entryPath(program, index));
}

export class SegmentTold {
  readonly #tables: RunTables;
  readonly #shown: (value: Value) => Shown | undefined;
  #calls: CallRan[] = [];
  #ranOwn = false;

  /** Of a run of `tables`; `shown` is a value as the run's record shows it, none with no record. */
  constructor(tables: RunTables, shown: (value: Value) => Shown | undefined) {
    this.#tables = tables;
    this.#shown = shown;
  }

  /** A call of the function `called` runs, started or resumed. */
  ran(called: number): void {
    this.#ranOwn ||= isProgramCode(this.#tables, called);
  }

  /** `invocation` begins, a call of the function `started`. */
  began(invocation: Invocation, started: number): void {
    if (isCall(invocation)) {
      this.#ranOwn = true;
      this.#calls.push({ kind: 'began', function: started });
    }
  }

  /** The call of `invocation` returned `value`. */
  returned(invocation: Invocation, value: Value): void {
    if (isCall(invocation)) {
      this.#calls.push({ kind: 'returned', value: this.#shown(value) });
    }
  }

  /** Whether the program's own work ran since the instance last committed (the banner). */
  get ranOwn(): boolean {
    return this.#ranOwn;
  }

  /** What the calls into the instance did since, in order. */
  get calls(): readonly CallRan[] {
    return this.#calls;
  }

  /** Begins what the next commit tells. */
  committed(): void {
    this.#ranOwn = false;
    this.#calls = [];
  }
}

/** What tells `observer` of `run`'s segments; none where nobody watches it. */
export const segmentTold = (run: Run, observer: RunObserver | undefined): SegmentTold | undefined =>
  observer && new SegmentTold(run.tables, (value) => run.recorder?.shown(value));
