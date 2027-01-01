/** Which steps of a record are stands (stands.ts), and the one a stop is on. */

import { describe, expect, it } from 'vitest';
import type { Site, SiteWords } from '../../../runtime/observer/sites.ts';
import { type StepOutline, standStoppedOn, standsOf } from './stands.ts';

const module = '/pkg/main';
const at = (line: number, column: number, words?: SiteWords): Site => ({
  function: `${module}.main`,
  module,
  line,
  column,
  ...(words === undefined ? {} : { words }),
});
const stretch = (from: readonly [number, number], to: readonly [number, number]): SiteWords => ({
  from: { line: from[0], column: from[1] },
  to: { line: to[0], column: to[1] },
});

describe('the stands of a record', () => {
  const steps: readonly StepOutline[] = [
    { step: 0, frame: 0, kind: 'call', function: 'main', parent: undefined },
    { step: 1, frame: 0, kind: 'statement', site: at(8, 3, stretch([8, 17], [8, 23])) },
    // The call its statement stands for says no place of its own.
    { step: 2, frame: 1, kind: 'call', function: 'bar', parent: 0 },
    { step: 3, frame: 1, kind: 'return' },
    {
      step: 4,
      frame: 2,
      kind: 'call',
      function: 'baz',
      parent: 0,
      site: at(8, 25, stretch([8, 25], [8, 31])),
    },
    { step: 5, frame: 2, kind: 'statement', site: undefined },
    { step: 6, frame: 2, kind: 'return' },
  ];

  it('are the statements that stand somewhere, and each call written, in its caller’s frame', () => {
    expect(standsOf(steps).map(({ step, frame }) => [step, frame])).toEqual([
      [1, 0],
      [4, 0],
    ]);
  });

  it('give a stop the last stand it is on the lines of', () => {
    expect(standStoppedOn(standsOf(steps), at(8, 9))?.step).toBe(4);
    expect(standStoppedOn(standsOf(steps), at(9, 3))).toBeUndefined();
    expect(standStoppedOn(standsOf(steps), undefined)?.step).toBe(4);
  });
});
