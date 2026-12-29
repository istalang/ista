/**
 * Where the statements of an entry told as it runs begin (definition/instructions/recording.ts):
 * a `statement` before the code of the operation each begins before, or before its block's exit.
 */

import type { StatementStart } from '../../checker/surface/flow/flow-ir.ts';
import type { FunctionContext } from '../context.ts';
import { isRecorded } from '../functions/recorded.ts';

/**
 * What writes, asked before each position of a block in turn, the `statement` of each of `starts`
 * beginning there: they stand in the order they begin, so one pass over them serves the block.
 */
export function statementBeginnings(
  context: FunctionContext,
  starts: readonly StatementStart[],
): (position: number) => void {
  if (!isRecorded(context)) {
    return () => undefined;
  }
  let next = 0;
  return (position) => {
    for (; starts[next]?.before === position; next += 1) {
      context.code.emit({
        kind: 'statement',
        span: (starts[next] as StatementStart).statement.span,
      });
    }
  };
}
