/**
 * A stream of the statement record: what it holds past its size reads as what a stream holding
 * everything reads, and a `restored` drops what never happened.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { RecordEvent } from '../../../runtime/run/compiled/recording/events.ts';
import { StreamSteps } from './stream-steps.ts';

const call = (frame: number, parent?: number, library = false): RecordEvent => ({
  kind: 'call',
  frame,
  function: frame % 3,
  ...(parent === undefined ? {} : { parent }),
  inputs: [],
  library,
});
const statement = (frame: number, at: number): RecordEvent => ({ kind: 'statement', frame, at });
const set = (frame: number, variable: number, value: bigint): RecordEvent => ({
  kind: 'set',
  frame,
  variable,
  value,
});
const returned = (frame: number): RecordEvent => ({ kind: 'return', frame, value: null });

const streamOf = (size: number, events: readonly RecordEvent[]) => {
  const stream = new StreamSteps(size);
  for (const event of events) {
    stream.heard(event);
  }
  return stream;
};

/** What a run may tell: each draw picks among what the calls running allow. */
const runs = fc
  .array(fc.tuple(fc.nat(4), fc.nat(), fc.nat(3), fc.bigInt({ min: 0n, max: 9n })), {
    maxLength: 120,
  })
  .map((draws) => {
    const events: RecordEvent[] = [];
    const running: number[] = [];
    let frames = 0;
    for (const [what, pick, variable, value] of draws) {
      const frame = running[pick % Math.max(running.length, 1)];
      if (frame === undefined || what === 0) {
        events.push(call(frames, frame, pick % 4 === 0));
        running.push(frames);
        frames += 1;
      } else if (what === 1) {
        events.push(statement(frame, pick % 7));
      } else if (what === 2) {
        events.push(set(frame, variable, value));
      } else if (what === 3) {
        events.push(returned(frame));
        running.splice(running.indexOf(frame), 1);
      } else {
        events.push({ kind: 'unwound', frame });
        running.splice(running.indexOf(frame), 1);
      }
    }
    return events;
  });

describe('a stream past its size', () => {
  it('reads each step it holds, and the stack at it, as a stream holding every step does', () => {
    fc.assert(
      fc.property(runs, fc.integer({ min: 1, max: 12 }), (events, size) => {
        const whole = streamOf(events.length + 1, events);
        const ring = streamOf(size, events);
        const { first, last } = ring.span;
        expect(last).toBe(whole.span.last);
        expect(first).toBe(Math.max(0, last - size + 1));
        expect(ring.span.dropped).toBe(first > 0);
        expect(ring.read(0, last)).toEqual(whole.read(first, last));
        for (let step = first; step <= last; step += 1) {
          expect(ring.stackAt(step)).toEqual(whole.stackAt(step));
        }
      }),
      { numRuns: 300 },
    );
  });

  it('holds no stack of a step it dropped, nor of one not told yet', () => {
    const stream = streamOf(2, [call(0), statement(0, 1), statement(0, 2)]);
    expect(stream.span).toEqual({ first: 1, last: 2, dropped: true });
    expect(stream.stackAt(0)).toBeUndefined();
    expect(stream.stackAt(3)).toBeUndefined();
    expect(stream.stackAt(2)?.map(({ frame, at }) => [frame, at])).toEqual([[0, 2]]);
  });
});

describe('the step a frame stands at', () => {
  it('is its last statement or its call, while it runs and the window holds that step', () => {
    const stream = streamOf(3, [call(0), statement(0, 1), call(1, 0), statement(0, 2)]);
    expect(stream.standsAt(0)).toBe(3);
    expect(stream.standsAt(1)).toBe(2);
    stream.heard(returned(1));
    expect(stream.standsAt(1)).toBeUndefined();
    stream.heard(statement(2, 1));
    stream.heard(statement(2, 2));
    // Its statement left the window: nothing of it is held to stand at.
    expect(stream.standsAt(0)).toBeUndefined();
  });
});

describe('a write', () => {
  it('is of the statement its frame stood at, whatever that statement called meanwhile', () => {
    const stream = streamOf(10, [
      call(0),
      statement(0, 1),
      call(1, 0),
      statement(1, 1),
      set(1, 0, 5n),
      returned(1),
      set(0, 0, 7n),
      statement(0, 2),
    ]);
    const changed = stream.read(0, 9).map((read) => read.changed.map(({ value }) => value));
    expect(changed).toEqual([[], [7n], [], [5n], [], []]);
    // Stepping through the call, the caller's variable is not written yet.
    expect(stream.stackAt(3)?.map(({ variables }) => [...variables])).toEqual([[[0, 5n]], []]);
    expect(stream.stackAt(4)?.at(-1)?.variables.get(0)).toBe(7n);
  });
});

describe('a stream restored', () => {
  const told = [call(0), statement(0, 1), set(0, 0, 1n), statement(0, 2), set(0, 0, 2n)];

  it('drops the steps told since, and what followed the last one standing', () => {
    const stream = streamOf(10, [...told, { kind: 'restored', kept: 3 }]);
    expect(stream.span).toEqual({ first: 0, last: 1, dropped: false });
    expect(stream.stackAt(1)?.[0]?.variables.get(0)).toBe(1n);
    // The next event is numbered after the restore's own.
    stream.heard(statement(0, 3));
    stream.heard({ kind: 'restored', kept: 4 });
    expect(stream.span.last).toBe(1);
  });

  it('to before what it folded away keeps the calls, with nothing said of what they held', () => {
    const stream = streamOf(1, [...told, { kind: 'restored', kept: 2 }]);
    expect(stream.span).toEqual({ first: 2, last: 1, dropped: true });
    stream.heard(statement(0, 1));
    expect(stream.span).toEqual({ first: 2, last: 2, dropped: true });
    expect(
      stream.stackAt(2)?.map(({ frame, at, variables }) => [frame, at, variables.size]),
    ).toEqual([[0, 1, 0]]);
  });
});

describe('what a future is of', () => {
  it('stays with a value once its frame ended and both left the window', () => {
    const future = { kind: 'future', id: 9, frame: 1 } as const;
    const stream = streamOf(2, [
      call(0),
      call(1, 0, true),
      { kind: 'of', frame: 1, of: { kind: 'instance', instance: 'job' } },
      { kind: 'set', frame: 0, variable: 0, value: future },
      returned(1),
      statement(0, 1),
      statement(0, 2),
    ]);
    expect(stream.causeOf(1)).toBeUndefined();
    expect(stream.stackAt(stream.span.last)?.[0]?.variables.get(0)).toEqual({
      ...future,
      of: { kind: 'instance', instance: 'job' },
    });
  });

  it('is said of a value told once its call ended, whose end then leaves the window', () => {
    const future = { kind: 'future', id: 9, frame: 1 } as const;
    const of = { kind: 'instance', instance: 'job' } as const;
    const told = [
      call(0),
      call(1, 0, true),
      { kind: 'of', frame: 1, of } as const,
      returned(1),
      statement(0, 1),
      { kind: 'set', frame: 0, variable: 0, value: future } as const,
    ];
    const stream = streamOf(2, [...told, statement(0, 2)]);
    expect(stream.causeOf(1)).toBeUndefined();
    expect(stream.stackAt(stream.span.last)?.[0]?.variables.get(0)).toEqual({ ...future, of });
    // Restored to before the call ended, it runs again: the cause is told anew, or not at all.
    const again = streamOf(9, [...told, { kind: 'restored', kept: 3 }, statement(0, 1)]);
    again.heard({ kind: 'set', frame: 0, variable: 0, value: future });
    expect(again.read(0, 9).at(-1)?.changed[0]?.value).toEqual(future);
    expect(again.causeOf(1)).toEqual(of);
  });
});
