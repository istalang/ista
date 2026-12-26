/**
 * What kind of holder each value of a flow is (proposal 25B, rule 3): the one answer to which
 * values may let go before their scope's end, which lowering lets go by (lowering/flow/life-ends.ts)
 * and the checker's copy demands read (rules/copies/flow-facts.ts), beside where each hands its value
 * over (hand-overs.ts).
 *
 * - **outside:** held by what the flow doesn't own, the whole time it runs: a global, a capture,
 *   `self` (the closure running), a transient (§7.1, its cell shared by every execution), a
 *   parameter the flow doesn't own (taken plain or by `&`; any of a flow written inline, a
 *   default's, whose entry holds it on past it).
 * - **cell:** a variable in a cell, which its closures hold too, so it holds to its scope's end.
 * - **variable:** a variable the flow owns, letting go at its last use.
 * - **heldRead:** a read holding its value (held-reads.ts), a holder of its own.
 * - **borrowing:** a copy or a part read used while nothing changes it, holding nothing of its own.
 * - **temporary:** any other value computed, holding what it was given.
 *
 * Only a variable and a held read let go before their scope's end.
 */

import { parameterPositionOf, transientsOf } from './flow-graph.ts';
import type { FlowFunction, ValueId } from './flow-ir.ts';
import { writesOf } from './uses.ts';

export type HolderKind = 'outside' | 'cell' | 'variable' | 'heldRead' | 'borrowing' | 'temporary';

/** What of a flow its reader knows: the parameters it owns, the reads that hold (held-reads.ts). */
export interface FlowOwnership {
  readonly ownsParameter: (index: number) => boolean;
  readonly holds: (read: ValueId) => boolean;
}

/** What kind of holder `value` of `flow` is (the banner). */
export function holderKindOf(
  flow: FlowFunction,
  value: ValueId,
  { ownsParameter, holds }: FlowOwnership,
): HolderKind {
  const found = flow.values[value];
  if (found?.kind === 'temporary') {
    if (holds(value)) {
      return 'heldRead';
    }
    const producer = writesOf(flow, value).at(-1);
    return producer?.op === 'copy' || producer?.op === 'read' ? 'borrowing' : 'temporary';
  }
  const parameter = parameterPositionOf(flow, value);
  if (
    found?.kind !== 'variable' ||
    flow.captures.includes(value) ||
    flow.self === value ||
    transientsOf(flow).includes(value) ||
    (parameter !== undefined && !ownsParameter(parameter))
  ) {
    return 'outside';
  }
  return found.inCell ? 'cell' : 'variable';
}
