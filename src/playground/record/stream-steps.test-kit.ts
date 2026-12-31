/**
 * What the tests of a stream of the statement record share: the events a run tells, written
 * short, a stream that heard some, and runs drawn at random.
 */

import fc from 'fast-check';
import type { RecordEvent } from '../../runtime/observer/record.ts';
import { StreamSteps } from './stream-steps.ts';

/** Whether `called` is a library's function, of those `call` draws. */
export const isLibrary = (called: number): boolean => called >= 3;

export const call = (frame: number, parent?: number, library = false): RecordEvent => ({
  kind: 'call',
  frame,
  function: (frame % 3) + (library ? 3 : 0),
  ...(parent === undefined ? {} : { parent }),
  inputs: [],
});
export const statement = (frame: number, at: number): RecordEvent => ({
  kind: 'statement',
  frame,
  at,
});
export const set = (frame: number, variable: number, value: bigint): RecordEvent => ({
  kind: 'set',
  frame,
  variable,
  value,
});
export const returned = (frame: number): RecordEvent => ({ kind: 'return', frame, value: null });

/** A stream keeping `size` steps of each kind that heard `events`. */
export const streamOf = (size: number, events: readonly RecordEvent[]) => {
  const stream = new StreamSteps({ authors: size, others: size }, isLibrary);
  for (const event of events) {
    stream.heard(event);
  }
  return stream;
};

/** What a run may tell: each draw picks among what the calls running allow. */
export const runs = fc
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
