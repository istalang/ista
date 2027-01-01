/**
 * A log line's fields are the ones §17.3 gives it, whatever else a record carries for a host that
 * watches a run (its job, its line, its place in a recording).
 */

import { describe, expect, it } from 'vitest';
import type { LogRecord } from '../../instance-state.ts';
import { logLine } from './log-lines.ts';

const record: LogRecord = {
  by: { name: 'main', kind: 'live' },
  time: 1000n,
  level: 'info',
  message: 'sent',
  fields: { to: 'ana' },
};

const line = {
  instance: 'main',
  time: '1970-01-01T00:00:01.000Z',
  level: 'info',
  message: 'sent',
  fields: { to: 'ana' },
};

describe('a log line', () => {
  it('names its run, its time as text, its level, message and fields', () => {
    expect(JSON.parse(logLine(record))).toEqual(line);
  });

  it('is the same line for a record an observer is told more of', () => {
    const watched: LogRecord = {
      ...record,
      job: { kind: 'job', instance: 'worker', job: 2, attempt: 1 },
      site: { function: '/pkg/main.main', module: '/pkg/main', line: 3, column: 5 },
      recorded: 7,
    };
    expect(logLine(watched)).toBe(logLine(record));
  });

  it('keeps as its milliseconds a time no date holds', () => {
    expect(logLine({ ...record, time: 10n ** 20n })).toContain('"time":100000000000000000000');
  });
});
