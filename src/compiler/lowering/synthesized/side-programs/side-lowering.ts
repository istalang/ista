/**
 * A side program lowered (definition/run/side-programs.ts): the closed calls a build runs, each a
 * start of its own (synthesized/side-programs/side-calls.ts), in a Definition beside the program's,
 * never into it, over the tables and the worklist every lowering shares (lower.ts): the interface's
 * leaves (described-program.ts) and a value the build computes (constant-evaluator.ts).
 *
 * - The calls are made over the side program's own lowering, which lays out the types their
 *   arguments are written as.
 * - That lowering is handed back with the program: what the run gives is read back through the
 *   tables that wrote it (result-forms.ts).
 */

import type { SideProgram } from '../../../../definition/run/side-programs.ts';
import type { Checker } from '../../../checker/check.ts';
import type { Lowering } from '../../context.ts';
import { type LoweringOptions, lowerReached, tablesOf } from '../../lower.ts';
import { listSideCalls, type SideCall } from './side-calls.ts';

/** A side program, with the lowering that wrote it. */
export interface LoweredSide {
  readonly program: SideProgram;
  readonly lowering: Lowering;
}

/** The side program running the calls `callsOf` asks for, each a start of its own. */
export function lowerSideProgram(
  checker: Checker,
  callsOf: (lowering: Lowering) => readonly SideCall[],
  options: LoweringOptions = {},
): LoweredSide {
  const tables = tablesOf(checker, false, options);
  const lowering = { checker, tables };
  const keys = listSideCalls(lowering, callsOf(lowering));
  lowerReached(checker, tables);
  const definition = tables.finish({ kind: 'program' });
  // Folding shares entries among instances, which the kept ones aren't: only unfolded code is theirs.
  const written = options.fold === false ? tables.writtenSlots() : undefined;
  return { program: { definition, keys, written }, lowering };
}
