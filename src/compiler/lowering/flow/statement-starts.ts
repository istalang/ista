/**
 * Where the statements of an entry told as it runs begin (definition/instructions/recording.ts):
 * a `statement` before the code of the operation each begins before, or before its block's exit.
 */

import type { StatementStart } from '../../checker/surface/flow/flow-ir.ts';
import type { FunctionContext } from '../context.ts';
import { isRecorded } from '../functions/recorded.ts';

/** Writes the `statement` of each of `starts` beginning before `position` of its block. */
export function beginStatements(
  context: FunctionContext,
  starts: readonly StatementStart[],
  position: number,
): void {
  if (!isRecorded(context)) {
    return;
  }
  for (const { before, statement } of starts) {
    if (before === position) {
      context.code.emit({ kind: 'statement', span: statement.span });
    }
  }
}
