/**
 * Where and when a timer was made, through a real run (timers-set.ts): the case the Clock's link
 * is for, a timer made on one line and awaited lines later in a `select`. Every timer of the
 * shared fixture is `await time.delay(…)`, made and awaited on one line, which cannot tell the
 * line that made a timer from the line that waits for it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { buildOf, program } from '../../testing/fixture.test-kit.ts';
import { sessionTest, startedAt } from '../session.test-kit.ts';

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
    const waiting = await until('the reminder to wait', ({ timers }) => timers.length === 1);

    const [timer] = waiting.timers;
    expect(timer).toMatchObject({
      of: { start: 'main' },
      at: startedAt + tenMinutes + hour,
      due: false,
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
