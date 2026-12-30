/**
 * How a mark is drawn once the code is newer than the build that runs: the run's marks are of
 * lines that may have moved, a build's error is of the code as it is typed.
 */

import { describe, expect, it } from 'vitest';
import { drawnAs, type LineMark, markClasses, OLD_MARK } from './line-mark.ts';

const ofTheRun: readonly LineMark[] = ['at', 'fail', 'replay', 'ran'];

describe('a mark of a build older than the code', () => {
  it('is muted where it is the run’s: its line may have moved', () => {
    expect(ofTheRun.map((mark) => drawnAs(mark, true))).toEqual(ofTheRun.map(() => OLD_MARK));
  });

  it('stays red where it is an error of the code as typed, which moved nowhere', () => {
    expect(drawnAs('error', true)).toBe(markClasses.fail);
    expect(drawnAs('error', false)).toBe(markClasses.fail);
  });

  it('is drawn as itself while the build is the code’s', () => {
    expect(ofTheRun.map((mark) => drawnAs(mark, false))).toEqual(
      ofTheRun.map((mark) => markClasses[mark]),
    );
  });
});
