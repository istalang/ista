/**
 * The breakpoints a run came to, over a run far longer than a session's test would wait for: what
 * it came to first is found by reading the run once, however often its lines began.
 */

import { expect, it } from 'vitest';
import type { Site } from '../../../runtime/instance-state.ts';
import type { StepOutline } from '../../history/lines.ts';
import type { Moment } from '../../history/stretches.ts';
import type { RunKept } from '../run/run-kept.ts';
import { Hits } from './hits.ts';

const site: Site = { function: '/pkg/main.main', module: '/pkg/main', line: 4, column: 3 };
const stream = 'start:main';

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
    lastSteps: new Map([[stream, passes - 1]]),
    outline: (_stream: string, from = 0) => steps.slice(from),
  };
  // The part of what a run keeps that is read, and nothing else of it.
  return { record, moments: { told } } as unknown as RunKept;
}

it('gives each pass after the one before it, and none after the last', () => {
  const hits = new Hits(looped(3), () => () => true);
  expect(hits.next()).toEqual({ moment: 0, step: 0 });
  expect(hits.next()).toBeUndefined();
  expect(hits.after({ moment: 0, step: 0 })).toEqual({ moment: 1, step: 1 });
  expect(hits.after({ moment: 0, step: 0 }, { moment: 1, step: 1 })).toBeUndefined();
  expect(hits.after({ moment: 2, step: 2 })).toBeUndefined();
});

it('is found at once among tens of thousands', () => {
  const hits = new Hits(looped(30_000), () => () => true);
  const began = performance.now();
  expect(hits.after({ moment: 29_998, step: 29_998 })).toEqual({ moment: 29_999, step: 29_999 });
  // A search reading the run again for each took half a second at two thousand.
  expect(performance.now() - began).toBeLessThan(1000);
});
