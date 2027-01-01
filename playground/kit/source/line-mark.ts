/**
 * A mark on a line of code and how it is drawn, the same wherever code is shown: the source read
 * only (source-view.tsx) and the page's editor, which takes classes alone, both draw by these
 * classes (page.css).
 *
 * Where a context waits (`at`), where the program failed (`fail`), an error of the code as it is
 * typed (`error`), the line a replay stands on (`replay`), a line it already ran (`ran`), a line
 * it did not (`dim`), the line a link went to (`link`).
 *
 * The words stood on within a line, a statement or one call of several, are marked over their
 * line's mark (`wordsClasses`), by the editor alone: the source read only marks whole lines.
 */

export type LineMark = 'at' | 'fail' | 'error' | 'replay' | 'ran' | 'dim' | 'link';

export const markClasses: Readonly<Record<LineMark, string>> = {
  at: 'ista-line-at',
  fail: 'ista-line-fail',
  // Drawn as a failure is: both say the code is wrong on this line.
  error: 'ista-line-fail',
  replay: 'ista-line-replay',
  // Drawn by its bright number alone: the class only names the line as run.
  ran: 'ista-line-ran',
  dim: 'ista-line-dim',
  link: 'ista-line-link',
};

/** The marks words within a line are stood on by: as the program stands, or in a replay. */
export type WordsMark = Extract<LineMark, 'at' | 'replay'>;

export const wordsClasses: Readonly<Record<WordsMark, string>> = {
  at: 'ista-words-at',
  replay: 'ista-words-replay',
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
