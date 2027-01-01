/**
 * Step out over a real run (stepping.ts, ../../../../src/playground/history/steps/stepping.ts): a
 * context's own function, the one `runtime.once` began, stepped out of where it first waits and
 * on the line after. The page offers Step out by the stack it reads at the place (`isWaitedFor`),
 * and the session lands it by the stack it reads there itself: both are asked here as the page
 * asks them, of one program built and run through a session.
 *
 * The steps' own tests hold the button on a stack written by hand, of one frame; a real record
 * holds, for a context's first lines, the frame of the line that began it too.
 */

import type { Place } from '@istalang/ista/playground';
import { ownCodeShown } from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, expect, it } from 'vitest';
import { lineStepOf } from '../../history/line-stood.ts';
import type { StepsRead } from '../../history/steps-read.ts';

const testing = closedAfterEach(afterEach);

const sara = 'context:leave-sara';
const of = { context: 'leave-sara' } as const;

/** The line each statement is on is counted from 1, the import first. */
const leave = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'live async fn main() -> Int:',
  '  const sara = runtime.once("leave-sara") requestLeave(3)',
  '  const given = await sara',
  '  given + 1',
  'ista async fn requestLeave(days: Int) -> Int:',
  '  const doubled = days * 2',
  '  await time.delay(1h)',
  '  const total = doubled + 1',
  '  await time.delay(1h)',
  '  total',
);

/** `leave` paused where the context first waits, on line 9 of its own function. */
async function waitingFirst() {
  const made = buildOf(leave);
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made);
  await session.done({ kind: 'pause' });
  await session.startMain();
  const { moments } = await session.until('the context to save at its first wait', (viewed) =>
    viewed.moments.some((each) => each?.stream === sara && each.what.kind === 'saved'),
  );
  const read: StepsRead = async (stream, from, to) =>
    (await session.done({ kind: 'steps', stream, from, to })).steps;
  const first: Place = { moment: moments.findLast((each) => each?.stream === sara)?.moment ?? -1 };
  /** Whether the page offers Step out at `place`: by the stack it reads where the line began. */
  const offersOut = async (place: Place): Promise<boolean> => {
    const at = await lineStepOf(session.view.get(), place, read);
    const { stack } = await session.done({
      kind: 'variables',
      paths: ownCodeShown,
      stream: sara,
      at: at ?? -1,
    });
    return stack[0]?.isWaitedFor === true;
  };
  const step = (way: 'over' | 'out', from: Place) =>
    session.done({ kind: 'stepTo', way, of, paths: ownCodeShown, from });
  return { session, first, offersOut, step };
}

it('offers Step out of a context’s own function the same on every line of it', async () => {
  const { first, offersOut, step } = await waitingFirst();
  const atFirstWait = await offersOut(first);
  const { place: next } = await step('over', first);
  expect(next).toBeDefined();
  const onTheLineAfter = await offersOut(next ?? first);
  // The line that began it waits for no return of it: it is called by no line.
  expect({ atFirstWait, onTheLineAfter }).toEqual({ atFirstWait: false, onTheLineAfter: false });
});

it('steps out of a context’s own function alike from its first wait and from the line after', async () => {
  /** How the context stands after a step out, taken from its first wait or from the line after it. */
  const steppedOut = async (from: 'the first wait' | 'the line after') => {
    const { session, first, step } = await waitingFirst();
    const after = from === 'the first wait' ? first : (await step('over', first)).place;
    await step('out', after ?? first);
    return session.view.get().contexts.get('leave-sara')?.state;
  };
  // Called by no line, out is the next line: it waits again, on line 11.
  expect(await steppedOut('the first wait')).toBe('waiting');
  expect(await steppedOut('the line after')).toBe('waiting');
});
