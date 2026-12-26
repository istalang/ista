/**
 * Where compiled code spends fuel (fuel.ts): every cycle of an entry's control flow passes an
 * instruction that spends, so no loop runs without paying per turn, whichever form prints it; and
 * every entry spends as it starts; and an instruction building a value spends for the value and each
 * part it names, in the one check its line carries.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { codeEntry } from '../../definition/definition.test-kit.ts';
import type { Instruction } from '../../definition/instructions/instruction.ts';
import { successorsOf } from '../../definition/instructions/instruction.ts';
import type { CodeFunction } from '../../definition/tables/functions.ts';
import { emitEntry } from '../entry.ts';
import { entries } from './control.test-kit.ts';
import { builtUnits, jumpedBackTo, spending, spendingFuel } from './fuel.ts';

/** Whether `entry`'s control flow, without the instructions in `cut`, has a cycle. */
function cycles(entry: CodeFunction, cut: ReadonlySet<number>): boolean {
  const state = new Map<number, 'open' | 'done'>();
  const visit = (at: number): boolean => {
    if (cut.has(at) || at >= entry.instructions.length || state.get(at) === 'done') {
      return false;
    }
    if (state.get(at) === 'open') {
      return true;
    }
    state.set(at, 'open');
    const instruction = entry.instructions[at];
    const found =
      instruction !== undefined && successorsOf(instruction, at).some((next) => visit(next));
    state.set(at, 'done');
    return found;
  };
  return entry.instructions.some((_, at) => visit(at));
}

describe('fuel in compiled code', () => {
  it('leaves no cycle of control flow that passes no instruction spending', () => {
    fc.assert(
      fc.property(entries, (entry) => {
        expect(cycles(entry, jumpedBackTo(entry))).toBe(false);
      }),
      { numRuns: 500 },
    );
  });

  it('spends as an entry starts, and where a loop turns', () => {
    const entry = codeEntry(
      [],
      [
        { kind: 'letGo', registers: [] },
        { kind: 'branch', condition: 0, whenTrue: 0, whenFalse: 2 },
        { kind: 'return', value: 0, releasing: [] },
      ],
    );
    expect(jumpedBackTo(entry)).toEqual(new Set([0]));
    const { lines, instructions } = emitEntry({
      naming: 'indexed',
      index: 0,
      entry,
      functions: [entry],
      types: [],
      constants: [],
      dictionaries: [],
      onFrames: false,
    });
    expect(lines[1]?.trim()).toBe(spendingFuel);
    const spends = lines.flatMap((line, at) => (line.includes(spendingFuel) ? [at] : []));
    expect(spends.map((at) => instructions[at])).toEqual([-1, 0]);
  });

  it.each<[string, Instruction, number]>([
    ['a tuple, its elements and itself', { kind: 'tuple', dst: 2, elements: [0, 1] }, 6],
    ['a value of no part, itself', { kind: 'array', dst: 2, elements: [] }, 4],
    [
      'an array, the items it names, a spread left to the run',
      {
        kind: 'array',
        dst: 2,
        elements: [
          { value: 0, spread: false },
          { value: 1, spread: true },
        ],
      },
      5,
    ],
    [
      'a map, the entries it names',
      {
        kind: 'map',
        dst: 3,
        entries: [
          { kind: 'entry', key: 0, value: 1 },
          { kind: 'spread', value: 2 },
        ],
      },
      5,
    ],
    ['an item appended, its one part', { kind: 'append', dst: 2, collection: 0, item: 1 }, 1],
    ['a value handed on, nothing', { kind: 'move', dst: 1, src: 0 }, 0],
  ])('charges %s', (_what, instruction, units) => {
    expect(builtUnits(instruction)).toBe(units);
  });

  it('spends for a value built where a loop turns in one check', () => {
    const entry = codeEntry(
      [],
      [
        { kind: 'tuple', dst: 1, elements: [] },
        { kind: 'branch', condition: 0, whenTrue: 0, whenFalse: 2 },
        { kind: 'return', value: 0, releasing: [] },
      ],
    );
    const { lines } = emitEntry({
      naming: 'indexed',
      index: 0,
      entry,
      functions: [entry],
      types: [],
      constants: [],
      dictionaries: [],
      onFrames: false,
    });
    expect(lines.filter((line) => line.includes(spending(5)))).toHaveLength(1);
    expect(lines.filter((line) => line.includes('fuel.'))).toHaveLength(2);
  });
});
