/**
 * The calls told of a stream whose earlier steps were dropped (calls-told.ts): what is read of
 * them is what the whole record gives, a caller that ended being no end of the walk.
 */

import { describe, expect, it } from 'vitest';
import { ownCodeShown } from '../../protocol/seen/paths-shown.ts';
import { callsIn, type FrameOf } from './calls-told.ts';
import type { StepOutline } from './stands.ts';
import { framesWaitedFor, waitedBy } from './stepping.ts';

/** The person's `main` calls a library's function, which calls another and returns before it. */
const whole: readonly StepOutline[] = [
  { step: 0, frame: 0, kind: 'call', parent: undefined, function: '/pkg/main.main' },
  { step: 1, frame: 1, kind: 'call', parent: 0, function: '/lib/kit/api.each' },
  { step: 2, frame: 2, kind: 'call', parent: 1, function: '/lib/kit/api.one' },
  { step: 3, frame: 1, kind: 'return' },
  { step: 4, frame: 2, kind: 'statement', site: undefined },
];
/** The stack at the last step: the call still running hangs under `main`. */
const stack: readonly FrameOf[] = [
  { frame: 2, function: '/lib/kit/api.one' },
  { frame: 0, function: '/pkg/main.main' },
];

describe('the calls told of a stream', () => {
  it.each([0, 1, 2, 3, 4])(
    'reach the same callers still running with its steps before %i dropped',
    (from) => {
      const held = whole.slice(from);
      const running = (steps: readonly StepOutline[]) => {
        const calls = callsIn(steps, stack);
        return [...calls.callersOf(2)].filter(
          (frame) => calls.endOf(frame) === Number.POSITIVE_INFINITY,
        );
      };
      expect(running(held)).toEqual([0]);
      expect(framesWaitedFor(stack, held, ownCodeShown)).toEqual(
        framesWaitedFor(stack, whole, ownCodeShown),
      );
    },
  );

  it('keep a caller that ended among the callers, while its call is held', () => {
    expect([...callsIn(whole, stack).callersOf(2)]).toEqual([1, 0]);
  });

  it('lay a stack over what the steps tell and leave it as told: read again with none, nothing hangs', () => {
    // The calls of frames 0 and 1 dropped: the stack hangs the running frame under `main`.
    const held = whole.slice(2);
    const laid = callsIn(held, stack);
    expect([...laid.callersOf(2)]).toEqual([1, 0]);
    expect(laid.endOf(1)).toBe(3);
    const bare = callsIn(held);
    expect([...bare.callersOf(2)]).toEqual([1]);
    expect(bare.functionOf(0)).toBeUndefined();
    expect([...callsIn(held, stack).callersOf(2)]).toEqual([1, 0]);
  });

  it("take a caller whose call is held no more as nobody's: what waits is the same with it held", () => {
    // A library's function calls a block of the person's, which nothing of the person's waits for.
    const called: readonly StepOutline[] = [
      { step: 0, frame: 1, kind: 'call', parent: undefined, function: '/lib/kit/api.each' },
      { step: 1, frame: 2, kind: 'call', parent: 1, function: '/pkg/main.block' },
      { step: 2, frame: 2, kind: 'statement', site: undefined },
    ];
    expect(waitedBy(2, callsIn(called), ownCodeShown)).toBeUndefined();
    expect(waitedBy(2, callsIn(called.slice(1)), ownCodeShown)).toBeUndefined();
  });
});
