/**
 * Where the lines of a text are in another of the same file: what keeps a breakpoint on its line as
 * the text is edited, from one build to the next and from a build to an editor's text.
 *
 * - **A line kept is where it went,** by the lines the two texts share.
 * - **A line edited in place stands:** of lines replaced by others, each is the one as far down.
 * - **A line removed gives way to the next one kept,** where whatever follows it now stands.
 */

import { type ChangeObject, diffArrays } from 'diff';

/** How many lines stand in place of those a part had, where they were replaced: `next`'s. */
const inPlace = (next: ChangeObject<string[]> | undefined): number =>
  next?.added === true ? next.count : 0;

/** Where each line of `from` is in `to`, both from one: the two texts compared once for them all. */
export function linesMoved(from: string, to: string): (line: number) => number {
  if (from === to) {
    return (line) => line;
  }
  const parts = diffArrays(from.split('\n'), to.split('\n'));
  /** By each line of `from`, the one of `to`; and the line of `to` the next part begins at. */
  const went: number[] = [];
  let now = 1;
  for (const [at, { added, removed, count }] of parts.entries()) {
    const standing = removed ? inPlace(parts[at + 1]) : count;
    for (let down = 0; down < count && !added; down += 1) {
      went.push(now + Math.min(down, standing));
    }
    now += removed ? 0 : count;
  }
  const last = now - 1;
  return (line) => Math.min(went[line - 1] ?? last, last);
}
