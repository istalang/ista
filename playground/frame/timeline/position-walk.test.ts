/**
 * A run's history a place at a time, both ways: every moment a place but a beginning, the lines a stretch ran
 * places before its stop, in one order across every stream.
 */

import type { Moment, Position, RecordedStep } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import type { StepsRead } from '../../view/history/steps-read.ts';
import { firstPlace, placeAfter, placeBefore } from './position-walk.ts';

const run = 1;
const mainStop = 3;
const jobStop = 6;
const mainEnd = 8;

const moment = (number: number, stream: string, kind: string, step?: number): Moment =>
  ({
    kind: 'moment',
    moment: number,
    stream,
    step,
    at: number,
    site: undefined,
    what: { kind },
  }) as Moment;

/** `main` runs to an await, a job runs to its own, `main` is answered and returns. */
const moments = [
  moment(0, 'main', 'began'),
  moment(1, 'main', 'awaited', mainStop),
  moment(2, 'job', 'began'),
  moment(3, 'job', 'awaited', jobStop),
  moment(4, 'main', 'answered', mainStop),
  moment(5, 'main', 'returned', mainEnd),
];
const viewed: Parameters<typeof placeBefore>[0] = {
  moments,
  run: { kind: 'run', run, life: 'live', paused: false, build: 1 },
};

/** The steps of each record that are lines of the person's code; every other is a call or a return. */
const lines: Readonly<Record<string, readonly number[]>> = {
  main: [1, 2, 5, 7],
  job: [0, 4],
};

const read: StepsRead = (stream, from, to) =>
  Promise.resolve(
    Array.from({ length: to - from + 1 }, (_, at) => from + at).map(
      (step) =>
        ({
          step,
          kind: lines[stream]?.includes(step) ? 'statement' : 'call',
          site: { function: 'f', module: stream, line: step, column: 1 },
        }) as RecordedStep,
    ),
  );

const brief = (place: Position | undefined): string =>
  place === undefined
    ? 'none'
    : `${place.moment}${place.step === undefined ? '' : `@${place.step}`}`;

/** Every place from `from` back to the first, in the order walked. */
async function walkedBack(from: Position | undefined): Promise<string[]> {
  const before = await placeBefore(viewed, from, read);
  return before === undefined ? [] : [brief(before), ...(await walkedBack(before))];
}

/** Every place from `from` on to the last, in the order walked. */
async function walkedForward(from: Position): Promise<string[]> {
  const after = await placeAfter(viewed, from, read);
  return after === undefined ? ['none'] : [brief(after), ...(await walkedForward(after))];
}

/**
 * A moment stands for the last line before it: `main`'s await for its line at step 2, its return
 * for step 7, the job's await for step 4.
 */
const back = ['5@5', '4', '3', '3@0', '1', '1@1'];

describe('the walk over a run', () => {
  it('goes back from the present, the last moment, over every stop and line, whatever stream ran it', async () => {
    expect(await walkedBack(undefined)).toEqual(back);
  });

  it('goes on over the same places to the last moment, and past it is none', async () => {
    expect(await walkedForward({ run, moment: 0 })).toEqual([...back.toReversed(), '5', 'none']);
  });

  it('reaches the next step of another stream from a stream’s last', async () => {
    // The job's await, then `main` answered: the place after is `main`'s.
    expect(brief(await placeAfter(viewed, { run, moment: 3 }, read))).toBe('4');
    expect(moments[4]?.stream).not.toBe(moments[3]?.stream);
  });

  it('walks a stretch whose steps the record dropped by its moments alone', async () => {
    const dropped: StepsRead = () => Promise.resolve([]);
    expect(brief(await placeBefore(viewed, { run, moment: 5 }, dropped))).toBe('4');
  });

  it('begins at the first line anybody ran', async () => {
    expect(brief(await firstPlace(viewed, read))).toBe('1@1');
  });

  it('leads nowhere back from the first line, or with nothing run', async () => {
    expect(await placeBefore(viewed, { run, moment: 1, step: 1 }, read)).toBeUndefined();
    expect(await placeBefore({ ...viewed, moments: [] }, undefined, read)).toBeUndefined();
  });
});
