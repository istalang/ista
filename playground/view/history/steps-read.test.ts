/** The record as a page looking back reads it: whole and once, for as long as it stands so. */

import type { RecordedStep } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { stepsLooked } from './steps-read.ts';

const stream = 'start:main';
const record = {
  kind: 'record',
  stream,
  first: 0,
  last: 40,
  authorsFrom: 0,
  othersFrom: 0,
} as const;
const run = 1;

/** A page over a record of forty steps, looking back or at the present; what it asks of `steps`. */
function reading(isBack: boolean) {
  const script = scripted((command) =>
    command.kind === 'steps'
      ? {
          result: {
            steps: Array.from(
              { length: command.to - command.from + 1 },
              (_, at): RecordedStep => ({ kind: 'unwound', step: command.from + at, frame: 0 }),
            ),
          },
        }
      : undefined,
  );
  script.tell(record);
  const session = () => ({
    command: script.view.send,
    now: { ...script.view.get(), position: isBack ? { run, moment: 0 } : undefined },
  });
  return {
    ...script,
    read: (from: number, to: number) => stepsLooked(session())(stream, from, to),
  };
}

const numbers = (steps: readonly RecordedStep[]) => steps.map(({ step }) => step);

it('is asked once however many places are read, and again once it went on', async () => {
  const { read, sentOf, tell } = reading(true);
  const every = await Promise.all([read(0, 3), read(2, 2), read(38, 40)]);
  expect(every.map(numbers)).toEqual([[0, 1, 2, 3], [2], [38, 39, 40]]);
  expect(sentOf('steps')).toEqual([{ kind: 'steps', stream, from: 0, to: 40 }]);
  tell({ ...record, last: 41 });
  expect(numbers(await read(41, 41))).toEqual([41]);
  expect(sentOf('steps')).toHaveLength(2);
});

it('is asked only for what is read past what was heard of it, and at the present', async () => {
  const back = reading(true);
  await back.read(41, 42);
  const now = reading(false);
  await now.read(39, 40);
  expect([...back.sentOf('steps'), ...now.sentOf('steps')]).toEqual([
    { kind: 'steps', stream, from: 41, to: 42 },
    { kind: 'steps', stream, from: 39, to: 40 },
  ]);
});
