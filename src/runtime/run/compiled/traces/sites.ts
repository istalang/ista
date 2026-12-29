/**
 * A place in the author's code as a host is told it (instance-state.ts `Site`), from what a build
 * keeps of one: a trace's nearest frame and a statement of the record are placed by this alone, so
 * both say the same line of the same code.
 */

import { positionIn } from '../../../../foundation/text/line-map.ts';
import type { Site } from '../../../instance-state.ts';

/** The site of `offset` in the module `module`, whose lines start at `lineStarts`, in `named`. */
export function siteAt(
  named: string,
  module: string,
  lineStarts: readonly number[],
  offset: number,
): Site {
  const { line, column } = positionIn(lineStarts, offset);
  return { function: named, module, line: line + 1, column: column + 1 };
}
