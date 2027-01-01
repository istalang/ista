/**
 * What the page writes beside a statement's line over real runs (line-marks.ts): only once the
 * statement is over, which the record says (`RecordedStep.over`), a function's last statement
 * too, and what a `case` binds beside that `case`, the arm a step stands on.
 */

import { ownCodeShown, type RecordedStep, statementsOf } from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import { lookedMarks } from './line-marks.ts';

const testing = closedAfterEach(afterEach);

const module = '/pkg/main';
const stream = 'start:main';

/** The line each statement is on is counted from 1. */
const counting = program(
  'fn noted(days: Int):',
  '  let seen = days',
  '  seen = seen + 1',
  'live async fn main():',
  '  noted(3)',
  '  let count = 1',
  '  count = count + 1',
);

const choosing = program(
  'extern live async fn ask() -> Int',
  'live async fn main() -> Int:',
  '  const chosen = await select:',
  '    case ask() as answer:',
  '      answer + 1',
  '  chosen',
);

/** `source` run to its end, its first call answered `answer`: its session, and `main`'s steps. */
async function ran(source: string, answer?: string) {
  const session = testing(buildOf(source));
  await session.startMain();
  if (answer !== undefined) {
    await session.leftToPerson(1);
    await session.done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: answer } });
  }
  const viewed = await session.until('the return of main told as a moment', ({ moments }) =>
    moments.some((each) => each?.stream === stream && each.what.kind === 'returned'),
  );
  const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 999 });
  return { session, viewed, steps };
}

const stepsOf = async (source: string, answer?: string): Promise<readonly RecordedStep[]> =>
  (await ran(source, answer)).steps;

/** What the page writes beside `line`, looking at the step `at`: the stream's steps up to it. */
const writtenAt = (steps: readonly RecordedStep[], at: number, line: number) =>
  lookedMarks(
    steps.filter(({ step }) => step <= at),
    undefined,
    () => 'a future',
  )
    .byModule.get(module)
    ?.values.get(line) ?? [];

/** The step of the statement of `steps` on `line`. */
const stepOn = (steps: readonly RecordedStep[], line: number): number =>
  statementsOf(steps).find(({ site }) => site.module === module && site.line === line)?.step ?? -1;

describe("a function's last statement", () => {
  it('has what it wrote beside it once the function returned, and not while it stands on it', async () => {
    const steps = await stepsOf(counting);
    expect(writtenAt(steps, stepOn(steps, 3), 3)).toEqual([]);
    expect(writtenAt(steps, stepOn(steps, 6), 3)).toEqual(['seen = 4']);
  });

  it('has it at the last place a walk of the run stands on, the return of what was started', async () => {
    const { session, viewed, steps } = await ran(counting);
    const { stretches } = await session.done({ kind: 'places', after: -1, paths: ownCodeShown });
    const last = stretches.flatMap(({ places }) => places).at(-1);
    const at = last?.step ?? viewed.moments[last?.moment ?? -1]?.step ?? -1;
    expect(steps.find(({ step }) => step === at)).toMatchObject({ kind: 'return' });
    expect(writtenAt(steps, stepOn(steps, 7), 7)).toEqual([]);
    expect(writtenAt(steps, at, 7)).toEqual(['count = 2']);
  });
});

describe('a `case` that binds', () => {
  it('is a line a step stands on, with what it binds beside it and not beside its `select`', async () => {
    const { session, steps } = await ran(choosing, '7');
    const own = statementsOf(steps).filter(({ site }) => site.module === module);
    expect(own.map(({ site }) => site.line)).toEqual([3, 4, 5, 6]);
    const [onCase, inArm] = [stepOn(steps, 4), stepOn(steps, 5)];
    // The arm taken is a place of the walk, its own.
    const { stretches } = await session.done({ kind: 'places', after: -1, paths: ownCodeShown });
    expect(stretches.flatMap(({ places }) => places.map(({ step }) => step))).toContain(onCase);
    expect(writtenAt(steps, onCase, 4)).toEqual([]);
    expect(writtenAt(steps, inArm, 4)).toEqual(['answer = 7']);
    expect(writtenAt(steps, inArm, 3)).toEqual([]);
  });
});

describe('a statement', () => {
  it('says the step that ended it, which is all the page goes by', async () => {
    const steps = await stepsOf(counting);
    const over = (line: number) => steps.find(({ step }) => step === stepOn(steps, line));
    expect(over(6)).toMatchObject({ over: stepOn(steps, 7) });
    expect(over(7)).toMatchObject({ over: steps.at(-1)?.step });
  });
});
