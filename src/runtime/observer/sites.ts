/**
 * A place in the program's code as a host is told it (`Site`), from what a build
 * keeps of one: a trace's nearest frame, a line of a trace's text and a statement of the record
 * are placed by this alone, so all say the same line of the same code. Whose code it is, its
 * module's path says (foundation/language/names/code-owner.ts).
 */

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
  /**
   * The words a step of the record stands on there (codegen/debug/stands.ts), which may begin past
   * the site itself, a statement's at the call it begins with: one-based, `to` past their last
   * character. A trace's frame says none.
   */
  readonly words?: SiteWords;
}

/** A stretch of a module's text, by where it begins and what it ends before. */
export interface SiteWords {
  readonly from: SitePoint;
  readonly to: SitePoint;
}

/** A place in a module's text, one-based. */
export interface SitePoint {
  readonly line: number;
  readonly column: number;
}

/** The site at `line` and `column`, one-based, of the module `module`, in the function `named`. */
export function siteOf(named: string, module: string, line: number, column: number): Site {
  return { function: named, module, line, column };
}

/** The point of the offset `at` in a module whose lines start at `lineStarts`. */
function pointAt(lineStarts: readonly number[], at: number): SitePoint {
  const { line, column } = positionIn(lineStarts, at);
  return { line: line + 1, column: column + 1 };
}

/** The site of `offset` in the module `module`, whose lines start at `lineStarts`, in `named`. */
export function siteAt(
  named: string,
  module: string,
  lineStarts: readonly number[],
  offset: number,
): Site {
  const { line, column } = pointAt(lineStarts, offset);
  return siteOf(named, module, line, column);
}

/** `site`, standing on the words from the offset `start` to `end` of its module. */
export const standingOn = (
  site: Site,
  lineStarts: readonly number[],
  [start, end]: readonly [start: number, end: number],
): Site => ({ ...site, words: { from: pointAt(lineStarts, start), to: pointAt(lineStarts, end) } });
