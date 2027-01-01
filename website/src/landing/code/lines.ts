/** A program's lines, as the landing's components draw and point at them. */

import type { ColoredPiece } from './colored-lines.ts';

export type Lines = readonly (readonly ColoredPiece[])[];

/**
 * The index of the one line of `lines` that holds `words`. The page points at a line by its words,
 * so a program edited past them stops the build instead of marking another line.
 */
export function lineOf(lines: Lines, words: string): number {
  const [found, ...others] = lines.flatMap((line, at) =>
    line
      .map(({ text }) => text)
      .join('')
      .includes(words)
      ? [at]
      : [],
  );
  if (found === undefined || others.length > 0) {
    const count = found === undefined ? 'No line' : `${others.length + 1} lines`;
    throw new Error(`${count} of the program: '${words}', where one must hold it.`);
  }
  return found;
}
