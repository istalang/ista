/**
 * A run's stretches, read off its moments: what set a stream going, where it stopped and its
 * commit make one, in the order they began, and a stop owns the steps since the stop before.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type Moment,
  momentsOf,
  type Stretch,
  stepsOwned,
  stretchesOf,
  stretchOf,
} from './stretches.ts';

type What = Moment['what'];

const began: What = { kind: 'began' };
const awaited: What = { kind: 'awaited', on: [{ kind: 'timer', until: 1 }] };
const answered: What = { kind: 'answered', on: { kind: 'timer' } };
const saved: What = { kind: 'saved', awaited: undefined };
const returned: What = { kind: 'returned', value: undefined };
const failed: What = { kind: 'failed', message: 'no' };

/** `told` as moments numbered in order: each a stream, what happened and the stream's step then. */
const history = (
  ...told: readonly (readonly [stream: string, what: What, step?: number])[]
): Moment[] =>
  told.map(([stream, what, step], moment) => ({
    kind: 'moment',
    moment,
    stream,
    step,
    at: moment,
    site: undefined,
    what,
    stood: { state: 'running', waits: [] },
  }));

/** A stretch in brief: its stream and the kinds of its moments. */
const brief = (stretch: Stretch): string =>
  `${stretch.stream}: ${momentsOf(stretch)
    .map(({ what }) => what.kind)
    .join(' ')}`;

const firstStop = 5;
const secondStop = 9;

/** A context that waits, is answered and returns, beside the start that made it. */
const run = history(
  ['start', began],
  ['context', began],
  ['context', awaited, firstStop],
  ['context', saved, firstStop],
  ['start', awaited, 2],
  ['context', answered, firstStop],
  ['context', returned, secondStop],
  ['context', saved, secondStop],
  ['start', answered, 2],
  ['start', failed, 2],
);

describe('the stretches of a run', () => {
  it('runs from what set a stream going to its stop and its commit, in the order they began', () => {
    expect(stretchesOf(run).map(brief)).toEqual([
      'start: began awaited',
      'context: began awaited saved',
      'context: answered returned saved',
      'start: answered failed',
    ]);
  });

  it('holds what still runs as a stretch with no stop', () => {
    const [running] = stretchesOf(history(['start', began]));
    expect(running?.stop).toBeUndefined();
  });

  it('skips a moment not heard yet', () => {
    const [first, , third] = run;
    const holed: Moment[] = [];
    if (first !== undefined && third !== undefined) {
      holed[first.moment] = first;
      holed[third.moment] = third;
    }
    expect(stretchesOf(holed).map(brief)).toEqual(['start: began', 'context: awaited']);
  });

  it('puts every moment in one stretch, each stream in its own, whatever is told', () => {
    const kinds = fc.constantFrom(began, awaited, answered, saved, returned, failed);
    const told = fc.array(fc.tuple(fc.constantFrom('a', 'b', 'c'), kinds), { maxLength: 40 });
    fc.assert(
      fc.property(told, (each) => {
        const moments = history(...each);
        const stretches = stretchesOf(moments);
        const held = stretches.flatMap((stretch) => momentsOf(stretch));
        expect(held.map(({ moment }) => moment).toSorted((one, other) => one - other)).toEqual(
          moments.map(({ moment }) => moment),
        );
        for (const stretch of stretches) {
          expect(new Set(momentsOf(stretch).map(({ stream }) => stream))).toEqual(
            new Set([stretch.stream]),
          );
        }
        const firsts = stretches.map((stretch) => momentsOf(stretch)[0]?.moment ?? -1);
        expect(firsts).toEqual(firsts.toSorted((one, other) => one - other));
      }),
    );
  });
});

describe('the steps of a stretch', () => {
  const stretches = stretchesOf(run);
  const numberOf = (stream: string, kind: What['kind']) =>
    run.find((moment) => moment.stream === stream && moment.what.kind === kind)?.moment ?? -1;

  it('are a stop’s from the step after the stop before, to its own', () => {
    expect(stepsOwned(stretches, numberOf('context', 'awaited'))).toEqual({
      from: 0,
      to: firstStop,
    });
    expect(stepsOwned(stretches, numberOf('context', 'returned'))).toEqual({
      from: firstStop + 1,
      to: secondStop,
    });
  });

  it('are none for what is no stop, or a stop that ran no step since the one before', () => {
    expect(stepsOwned(stretches, numberOf('context', 'began'))).toBeUndefined();
    expect(stepsOwned(stretches, numberOf('context', 'answered'))).toBeUndefined();
    expect(stepsOwned(stretches, numberOf('context', 'saved'))).toBeUndefined();
    expect(stepsOwned(stretches, numberOf('start', 'failed'))).toBeUndefined();
  });

  it('find the stretch of a moment by any of its moments', () => {
    const stretch = stretchOf(stretches, numberOf('context', 'answered'));
    expect(stretch && brief(stretch)).toBe('context: answered returned saved');
  });
});
