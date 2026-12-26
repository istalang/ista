/** A register is some value's for as long as a value given it last is in it (value-registers.ts). */

import { describe, expect, it } from 'vitest';
import { ValueRegisters } from './value-registers.ts';

describe('the registers of values', () => {
  it('holds a value in the register it was given last, and no more in the one before', () => {
    const registers = new ValueRegisters();
    registers.give(1, 10);
    registers.give(1, 11);
    expect(registers.of(1)).toBe(11);
    expect(registers.holdsValue(10)).toBe(false);
    expect(registers.holdsValue(11)).toBe(true);
  });

  it('keeps a register several values are in until the last of them is given another', () => {
    const registers = new ValueRegisters();
    registers.give(1, 10);
    registers.give(2, 10);
    registers.give(1, 11);
    expect(registers.holdsValue(10)).toBe(true);
    registers.give(2, 12);
    expect(registers.holdsValue(10)).toBe(false);
    expect([...registers.byValue]).toEqual([
      [1, 11],
      [2, 12],
    ]);
  });

  it('holds nothing in a register no value was given', () => {
    const registers = new ValueRegisters();
    expect(registers.of(1)).toBeUndefined();
    expect(registers.holdsValue(10)).toBe(false);
  });
});
