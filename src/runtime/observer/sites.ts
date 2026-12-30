/**
 * A place in the program's code as a host is told it (`Site`), from what a build
 * keeps of one: a trace's nearest frame, a line of a trace's text and a statement of the record
 * are placed by this alone, so all say the same line of the same code, and whose code it is.
 *
 * Whose a site is comes from its module's name (`ownerOf`), never from a mark carried
 * beside it: a trace's text keeps the module and nothing else, and reads back to the same site.
 */

import { type CodeOwner, ownerOf } from '../../foundation/language/names/code-owner.ts';
import { positionIn } from '../../foundation/text/line-map.ts';

/**
 * Where something happened, as a host shows it: the nearest frame of the program's own code that
 * led to it, its author's or a library's, the line that really ran, so only what the std does is
 * shown at the line that called it. A build keeping no names or lines gives none. Built by
 * `siteOf` alone.
 */
export interface Site {
  /** The function, as a trace names it. */
  readonly function: string;
  /** The module's name, as an import of the root package writes it (`/pkg/main`). */
  readonly module: string;
  /** One-based, as a trace writes them. */
  readonly line: number;
  readonly column: number;
  /** Whose code its module is: a library's is a package the program links, none of its author's. */
  readonly whose: CodeOwner;
}

/** The site at `line` and `column`, one-based, of the module `module`, in the function `named`. */
export function siteOf(named: string, module: string, line: number, column: number): Site {
  return { function: named, module, line, column, whose: ownerOf(module) };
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
