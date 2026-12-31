/**
 * What a stream of the statement record says past the steps themselves: a stack whole down to
 * what was started whichever call ended first, the step that ended each statement, and the same
 * stack whatever was asked before.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { call, returned, runs, set, statement, streamOf } from './stream-steps.test-kit.ts';

const framesOf = (stack: ReturnType<ReturnType<typeof streamOf>['stackAt']>) =>
  stack?.map(({ frame }) => frame);

describe('a frame whose caller ended', () => {
  it('hangs under the nearest caller still running, a caller that returned or was unwound alike', () => {
    const stream = streamOf(20, [
      call(0),
      call(1, 0),
      call(2, 1),
      call(3, 2),
      returned(2),
      statement(3, 1),
      { kind: 'unwound', frame: 1 },
      returned(3),
    ]);
    // As a caller ends it is still there; from the next step on, what it called is its caller's.
    expect(framesOf(stream.stackAt(4))).toEqual([2, 1, 0]);
    expect(framesOf(stream.stackAt(5))).toEqual([3, 1, 0]);
    expect(framesOf(stream.stackAt(7))).toEqual([3, 0]);
    expect(framesOf(stream.stackOf(0))).toEqual([0]);
  });

  it('does so where the steps that said so left the stream', () => {
    const events = [call(0), call(1, 0), call(2, 1), returned(1), statement(2, 1), statement(2, 2)];
    expect(framesOf(streamOf(1, events).stackAt(5))).toEqual([2, 0]);
    expect(framesOf(streamOf(1, events).stackOf(2))).toEqual([2, 0]);
  });

  it('leaves no stack cut short of a frame nothing running called, in any run', () => {
    fc.assert(
      fc.property(runs, (events) => {
        const stream = streamOf(events.length + 1, events);
        for (let step = 0; step <= stream.span.last; step += 1) {
          expect(stream.stackAt(step)?.at(-1)?.parent).toBeUndefined();
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe('a statement', () => {
  it("says the step that ended it: its frame's next statement or end, none while it is open", () => {
    const stream = streamOf(20, [
      call(0),
      statement(0, 1),
      call(1, 0),
      statement(1, 1),
      returned(1),
      set(0, 0, 7n),
      statement(0, 2),
    ]);
    const over = stream.read(0, 9).map((read) => read.over);
    expect(over).toEqual([undefined, 5, undefined, 4, undefined, undefined]);
  });

  it('was over by a step held where a stream holding every step says so, whatever was dropped', () => {
    fc.assert(
      fc.property(runs, fc.integer({ min: 1, max: 12 }), (events, size) => {
        const all = streamOf(events.length + 1, events).read(0, events.length);
        const read = streamOf(size, events).read(0, events.length);
        const wasOver = (over: number | undefined, by: number) => over !== undefined && over <= by;
        for (const { step, over } of read) {
          for (const { step: by } of read) {
            expect(wasOver(over, by)).toBe(wasOver(all[step]?.over, by));
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});

describe('the stack at a step', () => {
  it('is the same whichever steps were asked before it', () => {
    fc.assert(
      fc.property(runs, fc.array(fc.nat(), { maxLength: 12 }), (events, picks) => {
        const stream = streamOf(events.length + 1, events);
        const steps = stream.span.last + 1;
        for (const pick of steps === 0 ? [] : picks) {
          const step = pick % steps;
          expect(stream.stackAt(step)).toEqual(streamOf(events.length + 1, events).stackAt(step));
        }
      }),
      { numRuns: 200 },
    );
  });

  it('is read on from the step asked before, steps told and dropped between the two', () => {
    const stream = streamOf(3, [call(0), statement(0, 1), set(0, 0, 1n), statement(0, 2)]);
    expect(stream.stackAt(1)?.[0]?.variables.size).toBe(0);
    for (const event of [set(0, 0, 2n), statement(0, 3), statement(0, 4), set(0, 1, 3n)]) {
      stream.heard(event);
    }
    expect(stream.stackAt(1)).toBeUndefined();
    expect([...(stream.stackAt(4)?.[0]?.variables ?? [])]).toEqual([[0, 2n]]);
    stream.heard(statement(0, 5));
    expect([...(stream.stackAt(5)?.[0]?.variables ?? [])]).toEqual([
      [0, 2n],
      [1, 3n],
    ]);
  });

  it('says what a future is of whether or not it was asked before the call that gave it left', () => {
    const future = { kind: 'future', id: 9, frame: 1 } as const;
    const of = { kind: 'instance', instance: 'job' } as const;
    const held = (isAsked: boolean) => {
      const stream = streamOf(2, [
        call(0),
        call(1, 0, true),
        { kind: 'of', frame: 1, of },
        { kind: 'set', frame: 0, variable: 0, value: future },
        returned(1),
        statement(0, 1),
        statement(0, 2),
      ]);
      const asked = isAsked ? stream.stackAt(4) : undefined;
      expect(asked === undefined).toBe(!isAsked);
      for (const event of [call(2, 0, true), returned(2), call(3, 0, true), returned(3)]) {
        stream.heard(event);
      }
      return stream.stackKept(4)?.[0]?.variables.get(0);
    };
    expect(held(false)).toEqual({ ...future, of });
    expect(held(true)).toEqual({ ...future, of });
  });
});
