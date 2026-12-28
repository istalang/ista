/**
 * What each instruction spends of a step's fuel for the value it builds (§14, *Budgets*;
 * foundation/language/fuel-units.ts): an event of the Definition's code, as a jump back's unit is
 * (./fuel.ts), so every backend counts the same. Beside the one backend that reads it: cohesion
 * keeps a unit with its only user, and a second backend moves both counts to the Definition.
 *
 * - **A table over every kind**: an instruction added later says what it builds before it compiles,
 *   so none builds for free.
 * - **What the instruction names is priced here**: a value's record, and a unit per part it moves
 *   in. **What only a run knows is spent by the run**: the items a spread copies
 *   (runtime/run/compiled/value-builders.ts), every entry a map takes
 *   (foundation/language/values `setEntryInPlace`), and a value put into a union at a placement
 *   only the run reads.
 * - **A constant built where it stands** is priced by what writes it, at these prices: the
 *   instructions it stands for aren't the Definition's (literal.ts `builtInPlace`).
 */

import type { Instruction } from '../../definition/instructions/instruction.ts';
import { recordUnits } from '../../foundation/language/fuel-units.ts';
import { type Handlers, handlerOf } from '../../foundation/structures/kind-table.ts';

const nothing = (): number => 0;
const record = (): number => recordUnits;
/** A record's units and one for each of `parts` it moves in. */
export const recordOf = (parts: readonly unknown[]): number => recordUnits + parts.length;

const built: Handlers<undefined, Instruction, [], number> = {
  tuple: (_, i) => recordOf(i.elements),
  struct: (_, i) => recordOf(i.fields),
  variant: (_, i) => recordOf(i.fields),
  closure: (_, i) => recordOf(i.captures),
  array: (_, i) => recordOf(i.elements.filter((element) => !element.spread)),
  // Its fields are stored one by one, each a write into a record already paid for.
  blankStruct: record,
  newCell: record,
  // Its entries are spent as the map takes them, a literal's and a spread's alike.
  map: record,
  appendEntry: nothing,
  append: () => 1,
  // A variant of one field where the placement is written; the run's builder spends for any other.
  intoUnion: (_, i) => (i.placement.kind === 'member' ? recordUnits + 1 : 0),
  constant: nothing,
  move: nothing,
  copy: nothing,
  literalOf: nothing,
  currentClosure: nothing,
  tupleItem: nothing,
  structField: nothing,
  variantField: nothing,
  equal: nothing,
  not: nothing,
  order: nothing,
  primitive: nothing,
  load: nothing,
  store: nothing,
  reference: nothing,
  lend: nothing,
  endLend: nothing,
  transient: nothing,
  contextConstant: nothing,
  makeContextConstant: nothing,
  jump: nothing,
  branch: nothing,
  switch: nothing,
  return: nothing,
  unreachable: nothing,
  call: nothing,
  currentCall: nothing,
  given: nothing,
  rebound: nothing,
  park: nothing,
  stopped: nothing,
  letGo: nothing,
};

/** The units `instruction` spends for the value it builds; none for one building nothing. */
export function builtUnits(instruction: Instruction): number {
  return handlerOf(built, instruction)(undefined, instruction);
}
