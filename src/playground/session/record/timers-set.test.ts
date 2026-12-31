/**
 * Where and when a timer was made, through a real run (timers-set.ts): the case the Clock's link
 * is for, a timer made on one line and awaited lines later in a `select`. Every timer of the
 * shared fixture is `await time.delay(…)`, made and awaited on one line, which cannot tell the
 * line that made a timer from the line that waits for it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { timersOf } from '../../page/held/timers-due.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { sessionTest, startedAt } from '../session.test-kit.ts';
import { int } from './statement-record.test-kit.ts';

const madeLine = 5;
const awaitedLine = 7;

/** A reminder made after a first answer, awaited two lines later beside a second question. */
const reminding = program(
  "from '/std/time' import * as time",
  'extern live async fn ask(question: String) -> Int',
  'live async fn main() -> Int:',
  '  const first = await ask("How many?")',
  '  const reminder = time.delay(1h)',
  '  const again = ask("Again?")',
  '  await select:',
  '    case again as answer: first + answer',
  '    case reminder: first',
);

const tenMinutes = 600_000;
const hour = 3_600_000;

let tested: ReturnType<typeof sessionTest> | undefined;

afterEach(() => tested?.close());

describe('a timer made on one line and awaited on another', () => {
  it('is told with the line that made it and the time the clock had then, apart from its wait', async () => {
    tested = sessionTest(buildOf(reminding));
    const { done, startMain, leftToPerson, until } = tested;
    await startMain();
    await leftToPerson(1);
    // The clock is moved before the timer is made: its making is later than the run's start.
    await done({ kind: 'clock', move: { by: tenMinutes } });
    await until('the clock to move', ({ clock }) => clock === startedAt + tenMinutes);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '2' } });
    const waiting = await until(
      'the reminder to wait',
      (viewed) => timersOf(viewed, false).length === 1,
    );

    const [timer] = timersOf(waiting, false);
    expect(timer).toMatchObject({
      of: { start: 'main' },
      at: startedAt + tenMinutes + hour,
      stands: 'ahead',
    });
    // What waits for it is the `select`, lines later: the wait says where its timer was made.
    const wait = waiting.starts.get('main')?.waits.find(({ kind }) => kind === 'timer');
    expect(wait?.set?.site, 'the line of `const reminder = time.delay(1h)`').toMatchObject({
      function: '/pkg/main.main',
      line: madeLine,
    });
    expect(wait?.set?.at, 'made once the clock was moved, not as the run started').toBe(
      startedAt + tenMinutes,
    );
    expect(wait?.site?.line, 'the line of `await select:`').toBe(awaitedLine);
  });
});

/** Two timers of one instant, made an hour and two lines apart, and awaited together. */
const together = program(
  "from '/std/time' import * as time",
  'live async fn main() -> Int:',
  '  const long = time.delay(2h)',
  '  await time.delay(1h)',
  '  const short = time.delay(1h)',
  '  await select:',
  '    case long: 1',
  '    case short: 2',
);

describe('two timers due at one instant', () => {
  it('are two waits, each with the line that made it and the time it was made', async () => {
    tested = sessionTest(buildOf(together));
    const { startMain, ended } = tested;
    await startMain();
    const { moments } = await ended();
    const both = moments.findLast(({ what }) => what.kind === 'awaited')?.stood.waits ?? [];
    expect(both).toMatchObject([
      { kind: 'timer', until: startedAt + 2 * hour, set: { site: { line: 3 }, at: startedAt } },
      {
        kind: 'timer',
        until: startedAt + 2 * hour,
        set: { site: { line: 5 }, at: startedAt + hour },
      },
    ]);
    const ids = both.map((wait) => (wait.kind === 'timer' ? wait.timer : undefined));
    expect(new Set(ids).size, 'a name of its own each').toBe(2);
  });

  it('wait as two, each by its own name, and fire together at one step', async () => {
    tested = sessionTest(buildOf(together));
    const { done, startMain, until, ended } = tested;
    await done({ kind: 'pause' });
    await startMain();
    await until('the first timer to wait', (viewed) => timersOf(viewed, false).length === 1);
    await done({ kind: 'step' });
    const both = await until(
      'both to wait at one instant',
      (viewed) =>
        timersOf(viewed, false).length === 2 &&
        timersOf(viewed, false)[0]?.at === timersOf(viewed, false)[1]?.at,
    );
    const waits = both.starts.get('main')?.waits ?? [];
    const named = waits.map((wait) => (wait.kind === 'timer' ? wait.timer : undefined));
    expect(timersOf(both, false)).toMatchObject(
      named.map((timer) => ({
        of: { start: 'main' },
        timer,
        at: startedAt + 2 * hour,
        stands: 'ahead',
      })),
    );
    expect(new Set(named).size).toBe(2);
    // One step is one instant: both pass, and the `select` takes the first it lists.
    await done({ kind: 'step' });
    const over = await ended();
    expect(timersOf(over, false)).toEqual([]);
    expect(over.starts.get('main')).toMatchObject({ state: 'returned', returned: int(1) });
  });
});
