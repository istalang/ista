/** Sites written by hand, for the tests of where steps stand (spots.ts, stands.ts). */

import type { Site, SiteWords } from '../../../runtime/observer/sites.ts';

export const module = '/pkg/main';

/** A site of `main` at `line` and `column`, standing on `words` where given. */
export const at = (line: number, column: number, words?: SiteWords): Site => ({
  function: `${module}.main`,
  module,
  line,
  column,
  ...(words === undefined ? {} : { words }),
});

/** The words from the line and column `from` to those of `to`. */
export const stretch = (
  from: readonly [number, number],
  to: readonly [number, number],
): SiteWords => ({
  from: { line: from[0], column: from[1] },
  to: { line: to[0], column: to[1] },
});
