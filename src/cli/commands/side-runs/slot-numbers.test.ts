/**
 * A runner's kept slots by number (slot-numbers.ts): a slot keeps its number, two slots differ, and
 * a slot nothing holds any more is given back as released, once.
 */

import { expect, it } from 'vitest';
import { collectWhile } from '../../../../test/garbage.ts';
import type { WrittenSlot } from '../../../definition/run/written-functions.ts';
import { SlotNumbers } from './slot-numbers.ts';

const slot = (): WrittenSlot => ({ written: undefined });

it('numbers a slot once, and each slot apart', () => {
  const numbers = new SlotNumbers();
  const [first, second] = [slot(), slot()];
  expect(numbers.of(first)).toBe(numbers.of(first));
  expect(numbers.of(second)).not.toBe(numbers.of(first));
  expect(numbers.takeReleased()).toEqual([]);
});

it('gives back the number of a slot let go of, once, and of none still held', async () => {
  const numbers = new SlotNumbers();
  const held = slot();
  const kept = numbers.of(held);
  const dropped = numbers.of(slot());
  const released: number[] = [];
  await collectWhile(() => {
    released.push(...numbers.takeReleased());
    return released.length === 0;
  }, 20);
  expect(released).toEqual([dropped]);
  expect(numbers.takeReleased()).toEqual([]);
  expect(numbers.of(held)).toBe(kept);
});
