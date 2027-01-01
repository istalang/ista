/**
 * What a breakpoint's line stops at (docs/arch/playground.md, Breakpoints), through a session: its
 * first stand, once, a statement's or a call's written on a line under its statement's.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach } from '../record/statement-record.test-kit.ts';
import { session as stepped } from '../stepping.test-kit.ts';
import { hitOf, type Session, stopAt, stops } from './breakpoints.test-kit.ts';

const testing = closedAfterEach(afterEach);

describe('a line with a breakpoint', () => {
  it("stops once on a line that wrote several calls, at the line's first step", async () => {
    const tested = stepped(
      testing,
      program(
        'fn bar(n: Int) -> Int: n + 1',
        'fn foo(a: Int, b: Int) -> Int: a + b',
        'live async fn main() -> Int:',
        '  const x = foo(bar(1), bar(2))',
        '  x',
      ),
    );
    await stopAt(tested, [4]);
    await tested.startMain();
    const hit = await hitOf(tested, () => true);
    expect((await tested.standAt(hit))?.words).toEqual({
      from: { line: 4, column: 17 },
      to: { line: 4, column: 23 },
    });
    expect(await stops(tested)).toEqual(['start:main 4']);
  });

  it("stops on the line of a call written under its statement's, once, at that line's first stand", async () => {
    const spread = program(
      'fn bar(n: Int) -> Int: n + 1',
      'fn add(a: Int, b: Int, c: Int) -> Int: a + b + c',
      'live async fn main() -> Int:',
      '  const sum = add(',
      '    bar(1),',
      '    bar(2), bar(3),',
      '  )',
      '  sum',
    );
    const words = async (tested: Session) =>
      tested.wordsOf(await tested.standAt(await hitOf(tested, () => true)));
    const lines = ({ view }: Pick<Session, 'view'>) =>
      view.get().breakpoints.at.map(({ line }) => line);
    // The line of the second and third arguments: a stand begins on it, so it is stopped at.
    const under = stepped(testing, spread);
    await stopAt(under, [6]);
    expect(lines(under)).toEqual([6]);
    await under.startMain();
    expect(await words(under)).toBe('bar(2)');
    expect(await stops(under)).toHaveLength(1);
    // The statement's line and its first call's, both set, are one stop; a line no stand begins
    // on goes to the next that one does.
    const both = stepped(testing, spread);
    await stopAt(both, [4, 5, 7]);
    expect(lines(both)).toEqual([4, 5, 8]);
    await both.startMain();
    expect(await words(both)).toBe('bar(1)');
    expect(await stops(both)).toHaveLength(2);
  });
});
