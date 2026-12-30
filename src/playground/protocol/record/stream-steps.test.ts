/**
 * A stream of the statement record: what it holds past its size reads as what a stream holding
 * everything reads, the author's steps and the others each to that size, and a `restored` drops
 * what never happened.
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
  const stream = new StreamSteps({ authors: size, others: size });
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

/** `changed`, as each variable last stood: what steps dropped between wrote is told so. */
const lastWritten = (changed: readonly { readonly variable: number; readonly value: unknown }[]) =>
  new Map(changed.map(({ variable, value }) => [variable, value]));

/**
 * The numbers of the last `size` steps of the author's frames in `steps`, and of the others', and
 * the number after the last of the author's not among them.
 */
function numbersKept(steps: ReturnType<StreamSteps['read']>, size: number) {
  const authors = new Set<number>();
  const windows: { readonly author: number[]; readonly other: number[] } = {
    author: [],
    other: [],
  };
  for (const { step, event } of steps) {
    if (event.kind === 'call' && event.whose === 'author') {
      authors.add(event.frame);
    }
    windows[authors.has(event.frame) ? 'author' : 'other'].push(step);
  }
  const kept = [...windows.author.slice(-size), ...windows.other.slice(-size)].sort(
    (first, second) => first - second,
  );
  return {
    kept,
    authorsFrom: (windows.author.at(-size - 1) ?? -1) + 1,
    othersFrom: (windows.other.at(-size - 1) ?? -1) + 1,
  };
}

describe('a stream past its size', () => {
  it('reads each step it holds, and the stack at it, as a stream holding every step does', () => {
    fc.assert(
      fc.property(runs, fc.integer({ min: 1, max: 12 }), (events, size) => {
        const whole = streamOf(events.length + 1, events);
        const ring = streamOf(size, events);
        const { last } = whole.span;
        const all = whole.read(0, last);
        const { kept, authorsFrom, othersFrom } = numbersKept(all, size);
        expect(ring.span).toEqual({
          first: kept[0] ?? 0,
          last,
          authorsFrom,
          othersFrom,
        });
        const read = ring.read(0, last);
        expect(read.map(({ step }) => step)).toEqual(kept);
        for (const { step, event, function: called, changed } of read) {
          expect({ event, called }).toEqual({
            event: all[step]?.event,
            called: all[step]?.function,
          });
          expect(lastWritten(changed)).toEqual(lastWritten(all[step]?.changed ?? []));
        }
        for (let step = 0; step <= last; step += 1) {
          expect(ring.stackAt(step)).toEqual(kept.includes(step) ? whole.stackAt(step) : undefined);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('holds no stack of a step it dropped, nor of one not told yet', () => {
    const stream = streamOf(2, [call(0), statement(0, 1), statement(0, 2)]);
    expect(stream.span).toEqual({ first: 1, last: 2, authorsFrom: 1, othersFrom: 0 });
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
        const stood = new StreamSteps({ authors: size, others: size });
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

describe("a library's steps", () => {
  const looping = (frame: number, rounds: number) => [
    call(frame, 0, true),
    ...Array.from({ length: rounds }, (_, at) => statement(frame, at)),
    returned(frame),
  ];
  // Steps 0 and 1 are the author's, 2 to 23 the first library call's, 24 the author's again.
  const told = [
    call(0),
    statement(0, 1),
    set(0, 0, 1n),
    ...looping(1, 20),
    set(0, 1, 2n),
    statement(0, 2),
  ];

  it("never push out the author's, which are still read with their stacks", () => {
    const stream = streamOf(4, told);
    expect(stream.span).toEqual({ first: 0, last: 24, authorsFrom: 0, othersFrom: 20 });
    expect(stream.read(0, 24).map(({ step }) => step)).toEqual([0, 1, 20, 21, 22, 23, 24]);
    expect(
      stream.stackAt(1)?.map(({ frame, at, variables }) => [frame, at, [...variables]]),
    ).toEqual([[0, 1, []]]);
    expect([...(stream.stackAt(24)?.[0]?.variables ?? [])]).toEqual([
      [0, 1n],
      [1, 2n],
    ]);
    expect(stream.stackAt(2)).toBeUndefined();
    expect(stream.stackAt(21)?.map(({ frame, at }) => [frame, at])).toEqual([
      [1, 18],
      [0, 1],
    ]);
  });

  it("leave what they wrote of the author's with the author's line still held", () => {
    // A second library call pushes out the first's return, after which the author's line wrote.
    const stream = streamOf(4, [...told, ...looping(2, 9)]);
    const [, calling] = stream.read(0, 1);
    expect(calling?.changed.map(({ variable, value }) => [variable, value])).toEqual([
      [0, 1n],
      [1, 2n],
    ]);
    expect(stream.stackAt(1)?.[0]?.variables.get(1)).toBeUndefined();
    expect([...(stream.stackAt(24)?.[0]?.variables ?? [])]).toEqual([
      [0, 1n],
      [1, 2n],
    ]);
    expect(stream.stackOf(2)).toBeUndefined();
  });

  it('are kept to the size themselves, however many ran', () => {
    const stream = streamOf(4, [call(0), statement(0, 1), ...looping(1, 5000), statement(0, 2)]);
    const { authors, others } = stream.state;
    expect([authors.length, others.length]).toEqual([3, 4]);
    expect(authors.map(({ lost }) => lost?.calls.size ?? 0)).toEqual([0, 1, 0]);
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
    // A line's own writes are not there as it begins, nor is its caller's before the next.
    expect(stream.stackAt(3)?.map(({ variables }) => [...variables])).toEqual([[], []]);
    expect(stream.stackAt(4)?.map(({ variables }) => [...variables])).toEqual([[[0, 5n]], []]);
    expect(stream.stackAt(5)?.at(-1)?.variables.get(0)).toBe(7n);
  });
});

describe('a stream restored', () => {
  const told = [call(0), statement(0, 1), set(0, 0, 1n), statement(0, 2), set(0, 0, 2n)];

  it('drops the steps told since, and what followed the last one standing', () => {
    const stream = streamOf(10, [...told, { kind: 'restored', kept: 3 }]);
    expect(stream.span).toEqual({ first: 0, last: 1, authorsFrom: 0, othersFrom: 0 });
    expect(
      stream
        .read(0, 9)
        .at(-1)
        ?.changed.map(({ value }) => value),
    ).toEqual([1n]);
    // The next event is numbered after the restore's own.
    stream.heard(statement(0, 3));
    stream.heard({ kind: 'restored', kept: 4 });
    expect(stream.span.last).toBe(1);
  });

  it('to before what it folded away keeps the calls, with nothing said of what they held', () => {
    const stream = streamOf(1, [...told, { kind: 'restored', kept: 2 }]);
    // A number names one step for the stream's life: the step that never happened keeps its own.
    expect(stream.span).toEqual({ first: 3, last: 2, authorsFrom: 3, othersFrom: 3 });
    stream.heard(statement(0, 1));
    expect(stream.span).toEqual({ first: 3, last: 3, authorsFrom: 3, othersFrom: 3 });
    expect(
      stream.stackAt(3)?.map(({ frame, at, variables }) => [frame, at, variables.size]),
    ).toEqual([[0, 1, 0]]);
  });
});

describe('a stream restored among steps it dropped from between two held', () => {
  // The author's steps 0 and 1 are held; of the library's, 2 and 3 were dropped after step 1.
  const told = [call(0), statement(0, 1), call(1, 0, true), statement(1, 0), statement(1, 1)];
  const heldAfter = (kept: number) =>
    streamOf(2, [...told, statement(1, 2), { kind: 'restored', kept }]);

  it('to after them keeps what they did, and what is told next follows them', () => {
    const stream = heldAfter(4);
    expect(stream.span).toEqual({ first: 0, last: 1, authorsFrom: 0, othersFrom: 4 });
    stream.heard(set(1, 0, 7n));
    expect(
      stream.stackOf(1)?.map(({ frame, at, variables }) => [frame, at, [...variables]]),
    ).toEqual([
      [1, 0, [[0, 7n]]],
      [0, 1, []],
    ]);
    expect(stream.stackAt(1)?.map(({ frame }) => frame)).toEqual([0]);
  });

  it('to before one of them holds no step, the calls kept with nothing said of where they stand', () => {
    const stream = heldAfter(3);
    expect(stream.span).toEqual({ first: 6, last: 5, authorsFrom: 6, othersFrom: 6 });
    expect(stream.stackOf(1)?.map(({ frame, at }) => [frame, at])).toEqual([
      [1, undefined],
      [0, undefined],
    ]);
  });
});

describe('what a future is of', () => {
  const future = { kind: 'future', id: 9, frame: 1 } as const;
  const of = { kind: 'instance', instance: 'job' } as const;
  /** Calls of the std's enough to push its earlier steps out of a stream of size 2. */
  const later = [call(2, 0, true), returned(2), call(3, 0, true), returned(3)];

  it('stays with a value once its frame ended and both left the stream', () => {
    const stream = streamOf(2, [
      call(0),
      call(1, 0, true),
      { kind: 'of', frame: 1, of },
      { kind: 'set', frame: 0, variable: 0, value: future },
      returned(1),
      statement(0, 1),
      statement(0, 2),
      ...later,
    ]);
    expect(stream.causeOf(1)).toBeUndefined();
    expect(stream.stackAt(4)?.[0]?.variables.get(0)).toEqual({ ...future, of });
  });

  it('is said of a value told once its call ended, whose end then leaves the stream', () => {
    const told = [
      call(0),
      call(1, 0, true),
      { kind: 'of', frame: 1, of } as const,
      returned(1),
      statement(0, 1),
      { kind: 'set', frame: 0, variable: 0, value: future } as const,
    ];
    const stream = streamOf(2, [...told, statement(0, 2), ...later]);
    expect(stream.causeOf(1)).toBeUndefined();
    expect(stream.stackAt(4)?.[0]?.variables.get(0)).toEqual({ ...future, of });
    // Restored to before the call ended, it runs again: the cause is told anew, or not at all.
    const again = streamOf(9, [...told, { kind: 'restored', kept: 3 }, statement(0, 1)]);
    again.heard({ kind: 'set', frame: 0, variable: 0, value: future });
    expect(again.read(0, 9).at(-1)?.changed[0]?.value).toEqual(future);
    expect(again.causeOf(1)).toEqual(of);
  });

  it('is said of each value of a stack taken to be kept past its step', () => {
    const stream = streamOf(2, [
      call(0),
      call(1, 0, true),
      { kind: 'of', frame: 1, of },
      statement(0, 1),
      { kind: 'set', frame: 0, variable: 0, value: future },
      statement(0, 2),
    ]);
    expect(stream.stackAt(3)?.[0]?.variables.get(0)).toEqual(future);
    expect(stream.stackKept(3)?.[0]?.variables.get(0)).toEqual({ ...future, of });
    expect(stream.stackKept(9)).toBeUndefined();
  });

  it("is kept while a step told before its call's end is held, that end long gone", () => {
    const stream = streamOf(2, [
      call(0),
      call(1, 0, true),
      { kind: 'of', frame: 1, of },
      statement(0, 1),
      { kind: 'set', frame: 0, variable: 0, value: future },
      returned(1),
      ...later,
    ]);
    // The author's line holds the future as told, with no cause on it: a page reads it here.
    expect(stream.read(2, 2)[0]?.changed.map(({ value }) => value)).toEqual([future]);
    expect(stream.causeOf(1)).toEqual(of);
  });
});
