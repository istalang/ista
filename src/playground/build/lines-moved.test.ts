/** Where a line went between two texts of one file, by hand and over random edits. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { lineMoved } from './lines-moved.ts';

const text = (...lines: string[]) => lines.join('\n');

describe('a line in an edited text', () => {
  const before = text('a', 'b', 'c', 'd');

  it('follows lines put in and taken out above it', () => {
    expect(lineMoved(before, text('x', 'y', 'a', 'b', 'c', 'd'), 3)).toBe(5);
    expect(lineMoved(before, text('c', 'd'), 3)).toBe(1);
  });

  it('stands where it is edited in place', () => {
    expect(lineMoved(before, text('a', 'b', 'c + 1', 'd'), 3)).toBe(3);
    expect(lineMoved(before, text('x', 'a', 'b', 'c + 1', 'd'), 3)).toBe(4);
  });

  it('gives way to the next line where it is removed, the last where none is', () => {
    expect(lineMoved(before, text('a', 'c', 'd'), 2)).toBe(2);
    expect(lineMoved(before, text('a', 'b'), 4)).toBe(2);
  });
});

it('finds each line that both texts have once, and always a line of the other', () => {
  const lines = fc.uniqueArray(fc.string({ maxLength: 3 }).filter((line) => !line.includes('\n')));
  fc.assert(
    fc.property(lines, lines, lines, (head, middle, extra) => {
      const kept = middle.filter((line) => !head.includes(line));
      const added = extra.filter((line) => !(head.includes(line) || kept.includes(line)));
      const from = [...head, ...kept];
      const to = [...head, ...added, ...kept];
      for (const [at, line] of from.entries()) {
        expect(lineMoved(from.join('\n'), to.join('\n'), at + 1)).toBe(to.indexOf(line) + 1);
      }
    }),
  );
});
