/**
 * The line a place of the history stands on: the last of its own stretch, since by the step a
 * stream stopped at its calls had returned; and the lines before it, places of their own.
 */

import type { RecordedStep } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { lineStepOf, placesBefore } from './line-stood.ts';
import type { StepsRead } from './steps-read.ts';
import type { Moment } from './stretches.ts';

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

it('stands a moment on the last line of the stretch it stopped in', async () => {
  expect(await lineStepOf(viewed, { moment: 1 }, read)).toBe(2);
  // What was answered stands where its stream stopped before.
  expect(await lineStepOf(viewed, { moment: 2 }, read)).toBe(2);
  expect(await lineStepOf(viewed, { moment: mainStop }, read)).toBe(mainEnd - 1);
});

it('stands a step among those a moment owns on its own line', async () => {
  expect(await lineStepOf(viewed, { moment: mainStop, step: 5 }, read)).toBe(5);
});

it('makes a place of every line a stop owns but the one it stands for', async () => {
  expect(await placesBefore(viewed, 1, read)).toEqual([1]);
  expect(await placesBefore(viewed, mainStop, read)).toEqual([5]);
  expect(await placesBefore(viewed, 2, read)).toEqual([]);
});

it('stands at the place’s own step where the record holds no line of that stretch', async () => {
  const none: StepsRead = () => Promise.resolve([]);
  expect(await lineStepOf(viewed, { moment: 1 }, none)).toBe(mainStop);
  expect(await lineStepOf(viewed, { moment: 0 }, none)).toBeUndefined();
});
