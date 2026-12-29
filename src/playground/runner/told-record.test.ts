/**
 * The record a runner tells its session: gathered per stream, told when asked and before it
 * grows.
 */

import { describe, expect, it } from 'vitest';
import type { RecordEvent } from '../../runtime/run/compiled/recording/events.ts';
import type { Told } from '../protocol/runner-told.ts';
import { toldRecord } from './told-record.ts';

const statement = (at: number): RecordEvent => ({ kind: 'statement', frame: 1, at });

const recording = () => {
  const told: Told[] = [];
  return { told, record: toldRecord((each) => told.push(each)) };
};

describe('the record a runner tells', () => {
  it('names a live run by its start and durable runs by their context, each told when asked', () => {
    const { told, record } = recording();
    const main = record.listening({ name: 'main', durable: false });
    const job = record.listening({ name: 'job', durable: true });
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

  it('tells a stretch by itself once it is long, in the order told', () => {
    const { told, record } = recording();
    const main = record.listening({ name: 'main', durable: false });
    const events = Array.from({ length: 1200 }, (_, at) => statement(at));
    for (const event of events) {
      main?.(event);
    }
    expect(told.length).toBeGreaterThan(1);
    record.flush();
    expect(told.flatMap((each) => (each.kind === 'recorded' ? each.events : []))).toEqual(events);
  });
});
