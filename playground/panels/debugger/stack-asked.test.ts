/**
 * Where a stream's stack is read looking back: at the line it stood on, the last of its own
 * stretch, since by the step it stopped at its calls had returned.
 */

import type { RecordedStep } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import type { StepsRead } from '../../view/history/steps-read.ts';
import type { Moment } from '../../view/history/stretches.ts';
import { lineStepAt } from './stack-asked.ts';

const mainStop = 3;
const mainEnd = 8;
/** The steps of the record that are lines of the person's code. */
const lines = [1, 2, 5, mainEnd - 1];

const moment = (number: number, kind: string, step?: number): Moment =>
  ({ kind: 'moment', moment: number, stream: 'main', step, at: number, what: { kind } }) as Moment;

const viewed = {
  moments: [
    moment(0, 'began'),
    moment(1, 'awaited', mainStop),
    moment(2, 'answered', mainStop),
    moment(mainStop, 'returned', mainEnd),
  ],
};

const read: StepsRead = (_, from, to) =>
  Promise.resolve(
    Array.from({ length: to - from + 1 }, (_each, at) => from + at).map(
      (step) => ({ step, kind: lines.includes(step) ? 'statement' : 'call' }) as RecordedStep,
    ),
  );

it('reads a stream’s stack at the last line of the stretch it stopped in', async () => {
  expect(await lineStepAt(viewed, 'main', mainStop, read)).toBe(2);
  expect(await lineStepAt(viewed, 'main', mainEnd, read)).toBe(mainEnd - 1);
});

it('reads it at the step itself where the record holds no line of that stretch', async () => {
  const none: StepsRead = () => Promise.resolve([]);
  expect(await lineStepAt(viewed, 'main', mainStop, none)).toBe(mainStop);
});
