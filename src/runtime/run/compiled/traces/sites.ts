/**
 * A place in the program's code as a host is told it (instance-state.ts `Site`), from what a build
 * keeps of one: a trace's nearest frame, a line of a trace's text and a statement of the record
 * are placed by this alone, so all say the same line of the same code, and whose code it is.
 *
 * Whose a site is comes from its module's name (`isLibraryModule`), never from a mark carried
 * beside it: a trace's text keeps the module and nothing else, and reads back to the same site.
 */

import { isLibraryModule } from '../../../../foundation/language/names/library-modules.ts';
import { positionIn } from '../../../../foundation/text/line-map.ts';
import type { Site } from '../../../instance-state.ts';

/** The site at `line` and `column`, one-based, of the module `module`, in the function `named`. */
export function siteOf(named: string, module: string, line: number, column: number): Site {
  const site = { function: named, module, line, column };
  return isLibraryModule(module) ? { ...site, library: true } : site;
}

/** The site of `offset` in the module `module`, whose lines start at `lineStarts`, in `named`. */
export function siteAt(
  named: string,
  module: string,
  lineStarts: readonly number[],
  offset: number,
): Site {
  const { line, column } = positionIn(lineStarts, offset);
  return siteOf(named, module, line + 1, column + 1);
}
