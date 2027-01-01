/**
 * How a timer stands (timers-due.ts), by the clock and by how the run's timers pass: the one
 * decision the timeline and the debugger both draw.
 */

import { describe, expect, it } from 'vitest';
import { timersPass } from '../../history/pace.ts';
import { timerStands } from './timers-due.ts';

describe('how a timer stands', () => {
  it('is ahead until the clock reaches it, however the run stands, unless it is over', () => {
    expect(timerStands(10, 9, 'atOnce')).toBe('ahead');
    expect(timerStands(10, 9, 'held')).toBe('ahead');
    expect(timerStands(10, undefined, 'held')).toBe('ahead');
  });

  it('is held by a paused run once reached, and about to go off in one that plays', () => {
    expect(timerStands(10, 10, 'held')).toBe('held');
    expect(timerStands(10, 11, 'atOnce')).toBe('due');
  });

  it('never goes off once the run is over, reached or not', () => {
    expect(timerStands(10, 9, 'never')).toBe('missed');
    expect(timerStands(10, 11, 'never')).toBe('missed');
  });
});

describe('how a run lets its timers pass', () => {
  it('reads the life and the pace of the run, a pace chosen for the next run holding nothing', () => {
    expect(timersPass({ run: { life: 'live', paused: true } })).toBe('held');
    expect(timersPass({ run: { life: 'live', paused: false } })).toBe('atOnce');
    expect(timersPass({ run: { life: 'ended', paused: true } })).toBe('never');
    expect(timersPass({ run: { life: 'none', paused: true } })).toBe('atOnce');
    expect(timersPass({ run: undefined })).toBe('atOnce');
  });
});
