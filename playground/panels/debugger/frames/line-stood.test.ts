/**
 * The line a place of the history stands on: the one its moment's site names, whatever ran after
 * it, since by the step a stream stopped at its calls had returned.
 */

import type { Moment, RecordedStep } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import type { StepsRead } from '../../../view/history/steps-read.ts';
import { lineStepOf } from './line-stood.ts';

const mainStop = 3;
const mainEnd = 8;
/** The steps of the record that are lines of the person's code. */
const lines = [1, 2, 5, mainEnd - 1];

const siteOf = (line: number) => ({ function: 'f', module: '/pkg/main', line, column: 1 });

/** A moment at `step`, its line `line` where its site names one. */
const moment = (number: number, kind: string, step?: number, line?: number): Moment =>
  ({
    kind: 'moment',
    moment: number,
    stream: 'main',
    step,
    at: number,
    site: line === undefined ? undefined : siteOf(line),
    what: { kind },
  }) as Moment;

const viewed = {
  moments: [
    moment(0, 'began'),
    moment(1, 'awaited', mainStop, 2),
    moment(2, 'answered', mainStop, 2),
    moment(mainStop, 'returned', mainEnd),
  ],
};

const read: StepsRead = (_, from, to) =>
  Promise.resolve(
    Array.from({ length: to - from + 1 }, (_each, at) => from + at).map(
      (step) =>
        ({
          step,
          kind: lines.includes(step) ? 'statement' : 'call',
          site: siteOf(step),
        }) as RecordedStep,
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

it('stands where its site says, what that line called having run lines after it', async () => {
  // `main` returned from the line at step 5, which called what ran the line after it.
  const returned = { moments: [...viewed.moments.slice(0, -1), moment(3, 'returned', mainEnd, 5)] };
  expect(await lineStepOf(returned, { moment: 3 }, read)).toBe(5);
});

it('stands on a line of an earlier stretch, where a wait of it was waited for again', async () => {
  const again = { moments: [...viewed.moments.slice(0, -1), moment(3, 'awaited', mainEnd, 1)] };
  expect(await lineStepOf(again, { moment: 3 }, read)).toBe(1);
});

it('reads a record with gaps, its steps not one after another', async () => {
  const gaps: StepsRead = async (...asked) =>
    (await read(...asked)).filter(({ step }) => ![2, 3, 6].includes(step));
  // The line it stood on is gone: it stands at its own step, never on another line.
  expect(await lineStepOf(viewed, { moment: 1 }, gaps)).toBe(mainStop);
});

it('stands at the place’s own step where the record holds no line of that stretch', async () => {
  const none: StepsRead = () => Promise.resolve([]);
  expect(await lineStepOf(viewed, { moment: 1 }, none)).toBe(mainStop);
  expect(await lineStepOf(viewed, { moment: 0 }, none)).toBeUndefined();
});
