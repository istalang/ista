/**
 * The record a runner tells its session: gathered per stream, told when asked, and bounded in
 * rate and size however fast its runs tell, the session standing as if it had heard every event.
 */

import { describe, expect, it } from 'vitest';
import type { RecordEvent } from '../../runtime/observer/record.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import { StreamSteps } from '../record/stream-steps.ts';
import { toldRecord } from './told-record.ts';

const statement = (at: number): RecordEvent => ({ kind: 'statement', frame: 1, at });
const call: RecordEvent = { kind: 'call', frame: 1, function: 0, inputs: [] };
const set = (value: bigint): RecordEvent => ({ kind: 'set', frame: 1, variable: 0, value });

/** A record whose clock stands at `clock.now` until a test moves it. */
const recording = (size = 10_000) => {
  const stepsKept = { authors: size, others: size };
  const told: Told[] = [];
  const clock = { now: 0 };
  const record = toldRecord({
    send: (each) => told.push(each),
    stepsKept,
    isLibrary: () => false,
    now: () => clock.now,
  });
  return { told, clock, record };
};

/** A stream of `size` that heard what `told` says of the record, as a session's does. */
function heardBy(size: number, told: readonly Told[]): StreamSteps {
  const stream = new StreamSteps({ authors: size, others: size }, () => false);
  for (const each of told) {
    if (each.kind === 'recorded') {
      for (const event of each.events) {
        stream.heard(event);
      }
    } else if (each.kind === 'recordStands') {
      stream.stands(each.state);
    }
  }
  return stream;
}

describe('the record a runner tells', () => {
  it('names a live run by its start and durable runs by their context, each told when asked', () => {
    const { told, record } = recording();
    const main = record.recording({ kind: 'live', name: 'main' });
    const job = record.recording({ kind: 'instance', name: 'job' });
    job?.(statement(1));
    main?.(statement(2));
    main?.(statement(3));
    expect(told).toEqual([]);
    record.flush();
    expect(told).toEqual([
      { kind: 'recorded', of: { start: 'main' }, events: [statement(2), statement(3)] },
      { kind: 'recorded', of: { context: 'job' }, events: [statement(1)] },
    ]);
    record.flush();
    expect(told).toHaveLength(2);
  });

  it("tells a stream's first stretch at once, and its next ones as time passes", () => {
    const { told, clock, record } = recording();
    const main = record.recording({ kind: 'live', name: 'main' });
    const events = Array.from({ length: 3000 }, (_, at) => statement(at));
    for (const [index, event] of events.entries()) {
      clock.now = index;
      main?.(event);
    }
    // The first 512 at once, then a stretch each quarter of a second.
    expect(told.map((each) => (each.kind === 'recorded' ? each.events.length : 0))).toEqual([
      512, 512, 512, 512, 512,
    ]);
    record.flush();
    expect(told.flatMap((each) => (each.kind === 'recorded' ? each.events : []))).toEqual(events);
  });
});

describe('a run telling faster than it is heard', () => {
  const size = 40;

  /** A loop of `rounds` rounds told while the clock stands, then the clock moved and one more. */
  function spun(rounds: number) {
    const { told, clock, record } = recording(size);
    const whole = new StreamSteps({ authors: size, others: size }, () => false);
    const main = record.recording({ kind: 'live', name: 'main' });
    const hear = (event: RecordEvent) => {
      main?.(event);
      whole.heard(event);
    };
    hear(call);
    for (let round = 0; round < rounds; round += 1) {
      hear(statement(2));
      hear(set(BigInt(round)));
    }
    return { told, clock, record, whole, hear };
  }

  it('is told nothing while no time passes, whatever it tells, and holds a bounded lot', () => {
    const { told } = spun(200_000);
    // The first stretch alone: 400,000 events later, nothing more was posted.
    expect(told).toHaveLength(1);
  });

  it('is then told as it stands, once: its session stands as one that heard every event', () => {
    const { told, clock, record, whole, hear } = spun(200_000);
    clock.now = 1000;
    // A stretch more, at whose end the clock is read.
    for (let round = 0; round < 600; round += 1) {
      hear(statement(2));
    }
    expect(told.map(({ kind }) => kind)).toEqual(['recorded', 'recordStands']);
    record.flush();
    for (const stream of [heardBy(size, told), whole]) {
      expect(stream.span).toEqual(whole.span);
      expect(stream.read(whole.span.first, whole.span.last)).toEqual(
        whole.read(whole.span.first, whole.span.last),
      );
      // What the loop last wrote, by steps long dropped.
      expect(stream.stackOf(1)?.[0]?.variables.get(0)).toBe(199_999n);
    }
  });

  it('goes on in events once it is heard again, numbered as if none were let go', () => {
    const { told, clock, record, whole, hear } = spun(50_000);
    clock.now = 1000;
    record.flush();
    hear(statement(3));
    hear(set(7n));
    record.flush();
    expect(told.map(({ kind }) => kind)).toEqual(['recorded', 'recordStands', 'recorded']);
    const heard = heardBy(size, told);
    expect(heard.span).toEqual(whole.span);
    expect(heard.stackOf(1)?.[0]).toMatchObject({ at: 3, variables: new Map([[0, 7n]]) });
  });

  it('tells a state its own: what the run tells next changes nothing told', () => {
    const { told, clock, record, hear } = spun(50_000);
    clock.now = 1000;
    record.flush();
    const [, stood] = told;
    const before = structuredClone(stood);
    hear(statement(9));
    hear(set(1n));
    expect(stood).toEqual(before);
  });
});
