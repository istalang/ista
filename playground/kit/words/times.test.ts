/**
 * A time is written and typed in the person's own zone (times.ts): the same instant reads as
 * that zone's day and clock time, and what is typed back names the instant it was read from.
 */

import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clockTime, dayAndTime, stamp, timeTyped, yearOf } from './times.ts';

/** Runs the rest of the test in `zone`: Node reads the zone anew when `TZ` is set. */
const inZone = (zone: string) => vi.stubEnv('TZ', zone);

afterEach(() => {
  vi.unstubAllEnvs();
});

/** 2026-03-02 09:00 UTC, a Monday. */
const instant = Date.UTC(2026, 2, 2, 9, 0);

describe('a time written', () => {
  it.each([
    ['UTC', 'Mon 2 Mar 2026, 09:00'],
    ['Asia/Tehran', 'Mon 2 Mar 2026, 12:30'],
    ['America/Los_Angeles', 'Mon 2 Mar 2026, 01:00'],
    ['Pacific/Auckland', 'Mon 2 Mar 2026, 22:00'],
  ])('reads in %s as that zone has it', (zone, words) => {
    inZone(zone);
    expect(dayAndTime(instant)).toBe(words);
  });

  it('takes the day and the year from the zone, across midnight and the new year', () => {
    const newYear = Date.UTC(2027, 0, 1, 0, 30);
    inZone('America/Los_Angeles');
    expect(dayAndTime(newYear, 2026)).toBe('Thu 31 Dec, 16:30');
    expect(yearOf(newYear)).toBe(2026);
    inZone('Asia/Tehran');
    expect(dayAndTime(newYear, 2026)).toBe('Fri 1 Jan 2027, 04:00');
  });

  it('stamps a time with the day and the time of one zone', () => {
    const newYear = Date.UTC(2027, 0, 1, 0, 30);
    inZone('America/Los_Angeles');
    expect(stamp(newYear)).toBe('2026-12-31 16:30');
    inZone('Asia/Tehran');
    expect(stamp(newYear)).toBe('2027-01-01 04:00');
  });
});

describe('a time typed', () => {
  it('names the instant the zone has at that day and time, midnight where no time is typed', () => {
    inZone('Asia/Tehran');
    expect(timeTyped('2026-03-02 12:30')).toBe(instant);
    expect(timeTyped(' 2026-03-02T12:30 ')).toBe(instant);
    expect(timeTyped('2026-03-02')).toBe(Date.UTC(2026, 2, 1, 20, 30));
  });

  it.each(['', 'tomorrow', '2026-3-2', '2026-03-02 9:00', '09:00'])(
    'names none in “%s”',
    (typed) => {
      expect(timeTyped(typed)).toBeUndefined();
    },
  );

  it('reads back, in any zone, the minute a time was written at', () => {
    const zones = fc.constantFrom('UTC', 'Asia/Tehran', 'America/St_Johns', 'Pacific/Auckland');
    // Away from a zone's change of offset, where an hour is written twice or never.
    const minutes = fc.integer({ min: 0, max: 40_000_000 }).map((minute) => minute * 60_000);
    fc.assert(
      fc.property(zones, minutes, (zone, time) => {
        inZone(zone);
        const date = new Date(time);
        const two = (count: number) => String(count).padStart(2, '0');
        const typed = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${clockTime(time)}`;
        const back = timeTyped(typed);
        // An hour written twice names its first instant: the same words either way.
        expect(back === undefined ? undefined : clockTime(back)).toBe(clockTime(time));
      }),
    );
  });
});
