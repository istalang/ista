/**
 * What a page holds of its session's events (projection.ts): the rules its readers lean on
 * without a guard of their own.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { EventOf, SessionEvent } from '../../protocol/page-events.ts';
import { nothingProjected, projected } from './projection.ts';

const moment = (number: number, at: number): EventOf<'moment'> => ({
  kind: 'moment',
  moment: number,
  stream: 'start:main',
  step: undefined,
  at,
  site: undefined,
  what: { kind: 'began' },
  stood: { state: 'running', waits: [] },
});

describe('the moments a page holds', () => {
  it('have no hole and each its number for its place, whatever part of them is heard again', () => {
    const heardAgain = fc.array(fc.nat({ max: 20 }), { maxLength: 20 });
    fc.assert(
      fc.property(fc.nat({ max: 20 }), heardAgain, (count, again) => {
        const inOrder = Array.from({ length: count }, (_, number) => moment(number, 0));
        const repeated = again
          .filter((number) => number < count)
          .map((number) => moment(number, 1));
        const { moments } = [...inOrder, ...repeated].reduce(
          (held, body, id) => projected(held, { ...body, id: String(id) } as SessionEvent),
          nothingProjected,
        );
        expect(moments.map((held) => held.moment)).toEqual(inOrder.map((told) => told.moment));
        expect(moments.filter(({ at }) => at === 1).map((held) => held.moment)).toEqual(
          [...new Set(repeated.map((told) => told.moment))].sort((one, other) => one - other),
        );
      }),
    );
  });
});
