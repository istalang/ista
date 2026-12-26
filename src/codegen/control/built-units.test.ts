/**
 * What an instruction spends for the value it builds (built-units.ts): its record and each part it
 * names; nothing for what only the run can count, and nothing for one building nothing.
 */

import { expect, it } from 'vitest';
import type { Instruction } from '../../definition/instructions/instruction.ts';
import { recordUnits } from '../../foundation/language/fuel-units.ts';
import { builtUnits } from './built-units.ts';

it.each<[string, Instruction, number]>([
  ['a tuple: its record and its elements', { kind: 'tuple', dst: 2, elements: [0, 1] }, 2],
  ['a value of no part: its record', { kind: 'array', dst: 2, elements: [] }, 0],
  [
    'an array: the items it names, a spread left to the run',
    {
      kind: 'array',
      dst: 2,
      elements: [
        { value: 0, spread: false },
        { value: 1, spread: true },
      ],
    },
    1,
  ],
  [
    'a map: its record, its entries left to the map taking them',
    {
      kind: 'map',
      dst: 3,
      entries: [
        { kind: 'entry', key: 0, value: 1 },
        { kind: 'spread', value: 2 },
      ],
    },
    0,
  ],
  [
    'a value put into a union as a member: a variant of one field',
    { kind: 'intoUnion', dst: 1, src: 0, placement: { kind: 'member', variant: 0 } },
    1,
  ],
])('%s', (_what, instruction, parts) => {
  expect(builtUnits(instruction)).toBe(recordUnits + parts);
});

it.each<[string, Instruction, number]>([
  ['an item appended: its one part', { kind: 'append', dst: 2, collection: 0, item: 1 }, 1],
  ['a value handed on: nothing', { kind: 'move', dst: 1, src: 0 }, 0],
  [
    'a value going into a union as itself: nothing',
    { kind: 'intoUnion', dst: 1, src: 0, placement: { kind: 'itself' } },
    0,
  ],
])('%s', (_what, instruction, units) => {
  expect(builtUnits(instruction)).toBe(units);
});
