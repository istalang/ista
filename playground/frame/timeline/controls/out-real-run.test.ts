/**
 * Step out over a real run (stepping.ts, ../../../../src/playground/history/stepping.ts): a
 * context's own function, the one `runtime.once` began, stepped out of where it first waits and
 * on the line after. The page offers Step out by the stack it reads at the place (`hasCaller`),
 * and the session lands it by the stack it reads there itself: both are asked here as the page
 * asks them, of one program built and run through a session.
 *
 * The steps' own tests hold the button on a stack written by hand, of one frame; a real record
 * holds, for a context's first lines, the frame of the line that began it too.
 */

import { hasCaller, type Place } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { closedAfterEach } from '../../../../src/playground/session/record/statement-record.test-kit.ts';
import { buildOf, program } from '../../../../src/playground/testing/fixture.test-kit.ts';
import { lineStepOf } from '../../../view/history/line-stood.ts';
import type { StepsRead } from '../../../view/history/steps-read.ts';

const testing = closedAfterEach();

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
    const { stack } = await session.done({ kind: 'variables', stream: sara, at: at ?? -1 });
    return hasCaller(stack);
  };
  const step = (way: 'over' | 'out', from: Place) =>
    session.done({ kind: 'stepTo', way, of, libraries: false, from });
  return { session, first, offersOut, step };
}

it('offers Step out of a context’s own function the same on every line of it', async () => {
  const { first, offersOut, step } = await waitingFirst();
  const atFirstWait = await offersOut(first);
  const { place: next } = await step('over', first);
  expect(next).toBeDefined();
  const onTheLineAfter = await offersOut(next ?? first);
  expect({ atFirstWait, onTheLineAfter }).toEqual({
    atFirstWait: onTheLineAfter,
    onTheLineAfter,
  });
});

it('steps out of a context’s own function alike from its first wait and from the line after', async () => {
  /** How the context stands after a step out, taken from its first wait or from the line after it. */
  const steppedOut = async (from: 'the first wait' | 'the line after') => {
    const { session, first, step } = await waitingFirst();
    const after = from === 'the first wait' ? first : (await step('over', first)).place;
    await step('out', after ?? first);
    return session.view.get().contexts.get('leave-sara')?.state;
  };
  // Either it is called by no line, and out is the next line (it waits again, on line 11), or the
  // line that began it called it, and out is its end: one of the two, wherever in it one stands.
  expect(await steppedOut('the first wait')).toBe(await steppedOut('the line after'));
});
