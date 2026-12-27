/**
 * How long what is known of a value is asked (index.ts): while something of the flow may still
 * read it. Past that the state forgets it, at the operation it dies after or entering a block it
 * is dead in, so the state is the size of what is alive, not of the flow so far. A flow of many
 * blocks copies its state into each: holding every value before, that was the blocks times the
 * operations, and a whole write walked all of it.
 *
 * - **Alive** is the flow's liveness (surface/flow/liveness.ts), a temporary's and a variable's
 *   alike: read on some path on, before it is written whole.
 * - **What a closure captured** is asked where the closure is called, which keeps of it as of what
 *   it is passed (keeps.ts `valueCallKeeps`), and the flow's liveness ends at the closure's making:
 *   it is asked to the flow's end. Rejected: while the closure lives, which follows the closure's
 *   value through its copies for the few values a flow captures.
 * - **What a value names, and the write that gave it,** are asked only by an operation reading it.
 * - **What it holds** is asked through the values read out of it too, a keep into `made().rows`
 *   being one into what `made()` gave (flow-values.ts `rootOf`): while any of them is alive.
 * - What others hold of a variable's value is no fact of the variable: it stays until the variable
 *   is written or let go of, as before.
 */

import { memo } from '../../../../../foundation/structures/memo/index.ts';
import { operationsOf, valuesReadBy } from '../../../surface/flow/flow-graph.ts';
import type { BlockId, Operation, ValueId } from '../../../surface/flow/flow-ir.ts';
import type { FlowPosition } from '../../../surface/flow/uses.ts';
import type { CopyFlow } from '../flow-facts.ts';
import { rootOf } from '../flow-values.ts';

/** The values whose names, and those whose holdings, nothing reads past a position. */
export interface KnownEnds {
  readonly named: readonly ValueId[];
  readonly holders: readonly ValueId[];
}

/** While what is known of each value of a flow is asked (the banner). */
export interface KnownLives {
  /** What `operation` reads or writes of which nothing is asked after it. */
  readonly endingAt: (operation: Operation) => KnownEnds;
  /** Whether what `value` names is asked in `block` or past it, as it is entered. */
  readonly namedEntering: (value: ValueId, block: BlockId) => boolean;
  /** Whether what `holder` holds is asked in `block` or past it, as it is entered. */
  readonly holdsEntering: (holder: ValueId, block: BlockId) => boolean;
}

/** The lives of what is known of the values of `copy`'s flow. */
export function knownLivesOf(copy: CopyFlow): KnownLives {
  const { flow } = copy;
  // By holder, the values read out of it, itself one.
  const readOutOf = new Map<ValueId, ValueId[]>();
  const holderOf = flow.values.map((_, value) => {
    const holder = rootOf(copy, value) ?? value;
    memo(readOutOf, holder, () => []).push(value);
    return holder;
  });
  const captured = new Set(
    operationsOf(flow).flatMap((operation) =>
      operation.op === 'callValue' ? (copy.valueCallOf(operation)?.captured ?? []) : [],
    ),
  );
  // The one answer every end reads: what is asked of `value` past `at` (the banner).
  const asked = (value: ValueId, at: FlowPosition) =>
    captured.has(value) || copy.liveAfter(value, at);
  const holdsAfter = (holder: ValueId, at: FlowPosition) =>
    (readOutOf.get(holder) ?? [holder]).some((each) => asked(each, at));
  const ends = new Map<Operation, KnownEnds>();
  return {
    endingAt: (operation) =>
      memo(ends, operation, () => {
        const at = copy.positionOf(operation);
        if (at === undefined) {
          return { named: [], holders: [] };
        }
        const touched = new Set([
          ...valuesReadBy(operation),
          ...('into' in operation ? [operation.into] : []),
        ]);
        const named = [...touched].filter((value) => !asked(value, at));
        const holders = new Set(named.map((value) => holderOf[value] ?? value));
        return { named, holders: [...holders].filter((holder) => !holdsAfter(holder, at)) };
      }),
    namedEntering: (value, block) => asked(value, entering(block)),
    holdsEntering: (holder, block) => holdsAfter(holder, entering(block)),
  };
}

/** The position before a block's first operation. */
const entering = (block: BlockId): FlowPosition => ({ block, index: -1 });
