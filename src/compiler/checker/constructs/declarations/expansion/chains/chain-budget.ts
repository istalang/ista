/**
 * The budget of a chain of instances (instance-chains.ts). A chain with an end may still be more
 * than a build can make: each of `D0`..`Dn` carrying two annotations that read `D(n+1)` at two
 * types built from its own argument is 2^n distinct instances, each to be compiled, and no cycle;
 * and one annotation reading the next at `(S, S)` is n instances, the last of a type of 2^n parts.
 *
 * - **Counted in types:** an instance costs the types its type arguments are built from
 *   (`sizeOf`), which is what spelling its key and compiling it cost. Counted in instances, the
 *   second chain above passes at any length a build can't survive.
 * - **Counted per chain:** over the instances the chain of one value visits, through every value
 *   it leads to. Counted over a program, a large one would be refused for its size.
 * - **A fixed number**, as a run's fuel is (§14): the same error on every build and machine. Far
 *   past what code writes: a value whose witnesses instantiate a thousand types' worth of
 *   functions with no call written.
 *
 * Rejected: the budget alone, with no edges telling an endless chain (step-edges.ts). An endless
 * chain would be told only once the budget is spent, by an error that doesn't say it never ends.
 */

import { memo } from '../../../../../../foundation/structures/memo/index.ts';
import type { AnchoredSpan } from '../../../../../syntax/tree/positions.ts';
import { checkerDiagnostics } from '../../../../diagnostics/index.ts';
import type { Type } from '../../../../types/type/index.ts';
import { typeChildren } from '../../../../types/type/type-children.ts';

/** How many types the instances one value's chain visits may be built from (the banner). */
export const chainBudget = 1000;

/** How a chain not followed to its end ends: without one, or past its budget. */
export type ChainEnd = 'endless' | 'overrun';

const sizes = new WeakMap<Type, number>();

/**
 * How many types `type` is built from, itself among them, each counted wherever it is written:
 * what spelling it costs, however much of it is one object named twice. Kept per type, so a type
 * built from one counted before costs nothing more to count.
 */
function sizeOf(type: Type): number {
  return memo(sizes, type, () =>
    typeChildren(type).reduce((size, child) => size + sizeOf(child), 1),
  );
}

/** What an instance of `typeArguments` costs a chain (the banner). */
export function instanceCost(typeArguments: readonly Type[]): number {
  return typeArguments.reduce((cost, argument) => cost + sizeOf(argument), 0);
}

/** What a chain may still visit: one for a value and every value it leads to. */
export class ChainBudget {
  #left = chainBudget;

  /** Takes `cost`, an instance's, of what is left: `'overrun'` where that isn't left. */
  spent(cost: number): 'overrun' | undefined {
    this.#left -= cost;
    return this.#left < 0 ? 'overrun' : undefined;
  }
}

/** That the chain a value starts where `name` is instantiated ends as `end`, reported at `at`. */
export function chainEndDiagnostic(end: ChainEnd, at: AnchoredSpan, name: string) {
  return end === 'endless'
    ? checkerDiagnostics.expandingInstantiation(at, name)
    : checkerDiagnostics.chainOverBudget(at, name, chainBudget);
}
