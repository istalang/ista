/**
 * Where compiled code spends fuel (§14, *Budgets*; runtime/run/executions/fuel.ts): events of the
 * Definition's code, so every backend counts the same ones and a step over budget panics at the same
 * point on every run.
 *
 * - **An entry starting to run**, called or resumed after a wait, spends a unit, so recursion pays
 *   per call even where no loop is written.
 * - **An instruction a later one jumps back to** spends a unit each time control reaches it. Every
 *   cycle of an entry's control flow goes back in instruction order at least once, so every loop pays
 *   per turn, irreducible ones included, and the count is the IR's, whichever form (structured or
 *   jumping through `pc`) prints the entry.
 *   - Rejected: a unit per loop header of the control flow graph, which an irreducible entry lacks;
 *     a unit per back edge printed, which differs between the two forms' edges.
 * - **An instruction building a value** spends what the Definition says it builds
 *   (definition/instructions/built-units.ts), joined to its jump target's unit in the one check its
 *   line carries.
 */

import { operandsOf } from '../../definition/instructions/instruction.ts';
import type { CodeFunction } from '../../definition/tables/functions.ts';

/**
 * The statement spending `units` of the run's fuel (`fuel`, a local of the program's body), written
 * inline: a call of one shared function for it measured 6% slower on the Int loop benchmark.
 */
export function spending(units: number): string {
  return units === 1
    ? 'if (--fuel.left < 0) fuel.ranOut();'
    : `if ((fuel.left -= ${String(units)}) < 0) fuel.ranOut();`;
}

/** The statement spending one unit, as an entry starting to run does. */
export const spendingFuel = spending(1);

/** The instructions of `entry` that an instruction at or after them jumps to. */
export function jumpedBackTo(entry: CodeFunction): ReadonlySet<number> {
  const targets = new Set<number>();
  entry.instructions.forEach((instruction, at) => {
    for (const label of operandsOf(instruction).labels) {
      if (label <= at) {
        targets.add(label);
      }
    }
  });
  return targets;
}
