/**
 * Formatting parameter words and `confined` (§6.1, §6.4, §9): printed in their canonical order,
 * `mut` before `esc` and `confined` first in a head (as-written.test.ts has them written so).
 */

import { describe, expect, it } from 'vitest';
import { formatText } from './format.ts';

describe('parameter words (§6.1)', () => {
  it('print words in their canonical order, whatever order they were written in', () => {
    expect(formatText('fn f(esc mut x: T, y: fn(esc mut A)): ()\n')).toBe(
      'fn f(mut esc x: T, y: fn(mut esc A)): ()\n',
    );
    expect(formatText('extern confined fn f()\n')).toBe('confined extern fn f()\n');
  });
});
