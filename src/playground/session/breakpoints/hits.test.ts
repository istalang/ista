/**
 * The breakpoints a run came to, over a run far longer than a session's test would wait for: what
 * it came to first is found by reading the run once, never once for each.
 */

import { expect, it } from 'vitest';
import type { Site } from '../../../runtime/observer/sites.ts';
import type { StepOutline } from '../../history/lines.ts';
import type { Moment } from '../../history/stretches.ts';
import type { RunKept } from '../run/run-kept.ts';
import { Hits, type StopsAt } from './hits.ts';

const site: Site = {
  function: '/pkg/main.main',
  module: '/pkg/main',
  line: 4,
  column: 3,
  whose: 'author',
};
const stream = 'start:main';

const everywhere: StopsAt = { line: () => true, authors: true, libraries: false };

/** A loop's run, each of its `passes` a stretch of one line and the await after it. */
function looped(passes: number): Pick<RunKept, 'record' | 'moments'> {
  const steps = Array.from(
    { length: passes },
    (_, step): StepOutline => ({ step, frame: 0, kind: 'statement', site }),
  );
  const told = steps.map(
    ({ step }) =>
      ({ kind: 'moment', moment: step, stream, step, what: { kind: 'awaited' } }) as Moment,
  );
  const record = {
    spans: new Map([[stream, { first: 0, last: passes - 1, authorsFrom: 0, othersFrom: 0 }]]),
    outline: (_stream: string, from = 0) => steps.slice(from),
  };
  // The part of what a run keeps that is read, and nothing else of it.
  return { record, moments: { told } } as unknown as RunKept;
}

it('gives each pass after the one before it, no later than a place given, and none after the last', () => {
  const hits = new Hits(looped(3), () => everywhere);
  expect(hits.next()).toEqual({ moment: 0, step: 0 });
  expect(hits.next()).toBeUndefined();
  expect(hits.after({ moment: 0, step: 0 })).toEqual({ moment: 1, step: 1 });
  expect(hits.after({ moment: 0, step: 0 }, { moment: 1, step: 1 })).toEqual({
    moment: 1,
    step: 1,
  });
  expect(hits.after({ moment: 1, step: 1 }, { moment: 1, step: 1 })).toBeUndefined();
  expect(hits.after({ moment: 2, step: 2 })).toBeUndefined();
});

it('is found by reading what was told a few times over, however long the run', () => {
  const [short, long] = [10, 10_000].map((passes) => {
    const { record, moments } = looped(passes);
    let reads = 0;
    const counted = {
      get told() {
        reads += 1;
        return moments.told;
      },
    };
    const hits = new Hits({ record, moments: counted } as unknown as RunKept, () => everywhere);
    const last = passes - 1;
    expect(hits.after({ moment: last - 1, step: last - 1 })).toEqual({ moment: last, step: last });
    return reads;
  });
  expect(long).toBe(short);
});
