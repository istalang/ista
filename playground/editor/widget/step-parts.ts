/**
 * The step stood on, as the editor draws it: one part of its words on each of its lines, so
 * every line of a step over several reads as the step's.
 *
 * - **A part starts where the step's code starts on the first line, and at the line's very
 *   beginning on every later one,** indent included: the block is one shape, never a stair of
 *   indents.
 * - **It ends with the line's text,** the last one where the step's words end.
 * - **Each part says its place among them,** since their corners differ where one part meets
 *   the next (../../kit/source/line-mark.ts).
 * - Rejected: one range over all the lines. Monaco draws it well, but gives every line's piece
 *   one class, so no piece could round only its outer corners.
 */

import type { SiteWords } from '@istalang/ista/playground';
import type { StepPartShape } from '../../kit/source/line-mark.ts';

/** The part of a step on one line: columns from one, `to` past its last character. */
export interface StepPart {
  readonly line: number;
  readonly from: number;
  readonly to: number;
  readonly shape: StepPartShape;
}

/** Where the part of `line` stands among those of a step over `first` to `last`. */
function shapeOf(line: number, first: number, last: number): StepPartShape {
  if (first === last) {
    return 'only';
  }
  if (line === first) {
    return 'first';
  }
  return line === last ? 'last' : 'middle';
}

/** The parts of the step over `words`, a line each; `endOf` is the column past a line's text. */
export function stepParts(
  { from, to }: SiteWords,
  endOf: (line: number) => number,
): readonly StepPart[] {
  return Array.from({ length: to.line - from.line + 1 }, (_, at) => {
    const line = from.line + at;
    return {
      line,
      from: line === from.line ? from.column : 1,
      to: line === to.line ? to.column : endOf(line),
      shape: shapeOf(line, from.line, to.line),
    };
  });
}
