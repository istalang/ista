/**
 * What the closures a flow value may be may write while a call runs them (proposal 25B, rule 7),
 * as their summaries say (`Lifetimes.closureSummaryOf`): the captured variables they reassign or
 * open, and the handles whose state they write, through whatever they call.
 *
 * - **Which closures:** those it may be a copy of, or holds as a part it was made of (`[f, g]`, a
 *   tuple, a struct), followed back through the copies binding it and the parts of each value made.
 *   A temporary has the one operation that computed it, a variable every operation writing it
 *   (surface/flow/uses.ts), a parameter none: it is what the caller passed. A value read out of
 *   another, kept in one by a call (`fs.push(f)`), or a call's result, is one whose closures
 *   nothing here knows: a lambda stored and read back is unseen code, left to P4a.
 * - **A closure's captures** are its inputs by position, the `make`'s parts in that order: a
 *   captured `let`'s cell or a captured value.
 */

import type { FlowFunction, OperationOf, ValueId } from '../../surface/flow/flow-ir.ts';
import { walkedBack, writesOf } from '../../surface/flow/uses.ts';
import type { Type } from '../../types/type/index.ts';
import { type Summary, writtenCaptures } from '../lifetimes/summaries/summary.ts';

/** What a closure made in the flow being checked does, by its flow. */
export type ClosureSummaries = (closure: FlowFunction) => Summary | undefined;

/** What the closures a value may be may write. */
export interface ClosureWrites {
  /** The values they capture that they may reassign or open. */
  readonly captured: ReadonlySet<ValueId>;
  /** The types of the handles whose state they may write; `anything` where a summary is missing. */
  readonly handles: readonly Type[] | 'anything';
}

/** What the closures `value` may be may write (the banner). */
export function closureWrites(
  flow: FlowFunction,
  value: ValueId,
  summaries: ClosureSummaries,
): ClosureWrites {
  const captured = new Set<ValueId>();
  const handles: Type[] = [];
  for (const { made, parts } of closuresOf(flow, value)) {
    const summary = made.kind === 'closure' ? summaries(made.function) : undefined;
    if (summary === undefined) {
      return { captured: new Set(parts), handles: 'anything' };
    }
    for (const part of writtenCaptures(summary, parts)) {
      captured.add(part);
    }
    handles.push(...summary.writes.map(({ type }) => type));
  }
  return { captured, handles };
}

/** The `make`s of the closures `value` may be or hold (the banner). */
function closuresOf(flow: FlowFunction, value: ValueId): readonly OperationOf<'make'>[] {
  const copied = walkedBack(flow, value, (operation) => {
    if (operation.op === 'copy') {
      return [operation.from];
    }
    return operation.op === 'make' && operation.made.kind !== 'closure' ? operation.parts : [];
  });
  return [...copied].flatMap((each) =>
    writesOf(flow, each).filter(
      (operation): operation is OperationOf<'make'> =>
        operation.op === 'make' && operation.made.kind === 'closure',
    ),
  );
}
