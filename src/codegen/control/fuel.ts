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
 * - **An instruction building a value** spends what the value takes (`builtUnits`): a unit per part
 *   the instruction names, and `recordUnits` for the value itself. So what a step keeps grows by no
 *   more than it spent, whatever its code builds per turn of a loop, and a run out of memory is a
 *   run out of fuel first. The items a spread copies are known only as it runs, so the run's
 *   builders spend for them (runtime/run/compiled/value-builders.ts).
 *   - Rejected: a second budget counting what a run keeps, with a failure of its own: another
 *     counter checked at every construction for what fuel already bounds, as it bounds a string
 *     joined to itself (runtime/run/executions/fuel.ts `concat`).
 *   - Rejected: spending in the run's builders alone: a call spending a count read at run time
 *     where the instruction states it.
 */

import { type Instruction, operandsOf } from '../../definition/instructions/instruction.ts';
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

/**
 * What a built value spends for itself, beyond its parts: its record takes about 88 bytes in V8
 * where a part takes 8 (measured, a million of each kind kept), so a record holding nothing may
 * not cost what one slot does. At four, the most a step keeps per unit is an empty record held in
 * a slot, under 20 bytes a unit: a side run's default fuel keeps under a gigabyte.
 */
const recordUnits = 4;

/**
 * The units the instruction spends for the value it builds: none for one building nothing. An
 * appended item or entry takes a part of a value already built; a struct built blank takes its
 * parts as each is stored.
 */
export function builtUnits(instruction: Instruction): number {
  switch (instruction.kind) {
    case 'tuple':
      return recordUnits + instruction.elements.length;
    case 'struct':
    case 'variant':
      return recordUnits + instruction.fields.length;
    case 'closure':
      return recordUnits + instruction.captures.length;
    case 'array':
      return recordUnits + instruction.elements.filter((element) => !element.spread).length;
    case 'map':
      return recordUnits + instruction.entries.filter((entry) => entry.kind === 'entry').length;
    case 'intoUnion':
      return instruction.placement.kind === 'itself' ? 0 : recordUnits + 1;
    case 'blankStruct':
    case 'newCell':
      return recordUnits;
    case 'append':
    case 'appendEntry':
      return 1;
    default:
      return 0;
  }
}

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
