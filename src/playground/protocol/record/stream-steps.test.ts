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
  whose: library ? 'std' : 'author',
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

describe('a stream standing as another said', () => {
  // The runner tells a stream whole where its run outran it (runner/told-record.ts): the session's
  // must then go on exactly as one that heard every event.
  it('reads, and goes on, as the stream that heard every event', () => {
    fc.assert(
      fc.property(runs, fc.integer({ min: 1, max: 12 }), fc.nat(120), (events, size, cut) => {
        const at = Math.min(cut, events.length);
        const heard = streamOf(size, events.slice(0, at));
        const stood = new StreamSteps(size);
        // What it held before is dropped, whatever it was.
        stood.heard(call(99));
        stood.stands(structuredClone(heard.state));
        for (const event of events.slice(at)) {
          heard.heard(event);
          stood.heard(event);
        }
        const { first, last } = heard.span;
        expect(stood.span).toEqual(heard.span);
        expect(stood.read(first, last)).toEqual(heard.read(first, last));
        for (let step = first; step <= last; step += 1) {
          expect(stood.stackAt(step)).toEqual(heard.stackAt(step));
        }
        expect(stood.state).toEqual(heard.state);
      }),
      { numRuns: 300 },
    );
  });
});

describe('the stack of a running frame', () => {
  it('is read as it stands, whatever steps left the window, and of no frame that ended', () => {
    const stream = streamOf(2, [call(0), statement(0, 1), set(0, 0, 5n), call(1, 0), returned(1)]);
    stream.heard(call(2, 0));
    stream.heard(statement(2, 3));
    expect(stream.span.first).toBe(4);
    expect(stream.stackOf(2)?.map(({ frame, at }) => [frame, at])).toEqual([
      [2, 3],
      [0, 1],
    ]);
    expect(stream.stackOf(0)?.[0]?.variables.get(0)).toBe(5n);
    expect(stream.stackOf(1)).toBeUndefined();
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
