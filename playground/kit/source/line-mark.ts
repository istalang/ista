/**
 * A mark on a line of code and how it is drawn: the page's editor takes classes alone, and draws
 * by these (page.css).
 *
 * Where a context waits (`at`), where the program failed (`fail`), an error of the code as it is
 * typed (`error`), the line a replay stands on (`replay`), a line it already ran (`ran`), a line
 * it did not (`dim`), the line a link went to (`link`).
 *
 * The step stood on, a statement or one call of several, is drawn the same on every line it
 * holds a piece of, whatever that line's own mark: the line by `STEP_LINE`, and the step's words
 * on it over that (`stepPartClasses`). A replay's line is a step's line, so it is drawn as one.
 */

export type LineMark = 'at' | 'fail' | 'error' | 'replay' | 'ran' | 'dim' | 'link';

export const markClasses: Readonly<Record<LineMark, string>> = {
  at: 'ista-line-at',
  fail: 'ista-line-fail',
  // Drawn as a failure is: both say the code is wrong on this line.
  error: 'ista-line-fail',
  // Named as a replay's, drawn as the step's line it is (page.css).
  replay: 'ista-line-replay',
  // Drawn by its bright number alone: the class only names the line as run.
  ran: 'ista-line-ran',
  dim: 'ista-line-dim',
  link: 'ista-line-link',
};

/** A line holding a piece of the step stood on, over its full width. */
export const STEP_LINE = 'ista-step-line';

/** Where the step's words on one line stand among those of its other lines: their corners differ. */
export type StepPartShape = 'only' | 'first' | 'middle' | 'last';

/** The step's words on one line, drawn over the line. */
export const stepPartClasses: Readonly<Record<StepPartShape, string>> = {
  only: 'ista-step-part',
  first: 'ista-step-part ista-step-part-first',
  middle: 'ista-step-part ista-step-part-middle',
  last: 'ista-step-part ista-step-part-last',
};

/** A marked line of a build older than the code: its line may have moved. */
export const OLD_MARK = 'ista-line-old';

/**
 * The class `mark` is drawn by; `old` says the run's marks are of a build older than the code,
 * so each is muted, but an error, which is of the code as typed, and a dimmed line.
 */
export function drawnAs(mark: LineMark, old: boolean): string {
  return old && mark !== 'dim' && mark !== 'error' ? OLD_MARK : markClasses[mark];
}
/** A value written beside the line that changed it. */
export const VALUE_MARK = 'ista-line-value';
/** The number of a line whose mark is said out. */
export const STRONG_NUMBER = 'ista-line-number';

/** The marks said out: the line's number is bright beside each. */
export const strong: ReadonlySet<LineMark> = new Set([
  'at',
  'fail',
  'error',
  'replay',
  'ran',
  'link',
]);
