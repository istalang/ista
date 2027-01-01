/**
 * The one walk up a chain of callers: for the calls a stream holds (calls-held.ts), and for those
 * its steps tell (history/steps/calls-told.ts).
 *
 * A frame is numbered after the one that called it (runtime `Recording.frame`), so a chain's
 * numbers fall, and the walk ends where one would not: no record read wrong goes round for good.
 */

/** The frames that called `frame`, the nearest first: its parent by `parentOf`, that one's, and on. */
export function* callersOf(
  frame: number,
  parentOf: (frame: number) => number | undefined,
): Generator<number> {
  let below = frame;
  for (let at = parentOf(frame); at !== undefined && at < below; at = parentOf(at)) {
    yield at;
    below = at;
  }
}
