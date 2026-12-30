/**
 * How the page writes a time (the canvas, Words): a day and a clock time, the year only where it
 * differs from the year the playground's clock started in, and a span in its two largest units.
 *
 * - **UTC, always:** a playground's clock is the program's, which knows no zone of a person's, so
 *   the same run reads the same on every machine and in a test.
 * - Never rounded to "about": a span says its days and hours, or its hours and minutes.
 */

import { counted } from '@istalang/ista/playground';

const second = 1000;
const minute = 60_000;
const minutesPerHour = 60;
const minutesPerDay = 1440;

const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const twoDigits = (count: number) => String(count).padStart(2, '0');

/** The clock time of `time`: `10:00`. */
export function clockTime(time: number): string {
  const date = new Date(time);
  return `${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())}`;
}

/** The day of `time`, `Tue 29 Dec`, with its year unless it is `year`. */
export function dayOf(time: number, year?: number): string {
  const date = new Date(time);
  const own = date.getUTCFullYear();
  const day = `${days[date.getUTCDay()]} ${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
  return own === year ? day : `${day} ${own}`;
}

/** `time` as a day and a clock time; `year` is the year that goes without saying. */
export function dayAndTime(time: number, year?: number): string {
  return `${dayOf(time, year)}, ${clockTime(time)}`;
}

/** The year of `time`. */
/** A time as a database or a log writes one, to the minute: `2026-12-29 10:00`. */
export function stamp(time: number): string {
  const date = new Date(time);
  const day = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
  return `${day.map(twoDigits).join('-')} ${clockTime(time)}`;
}

export const yearOf = (time: number): number => new Date(time).getUTCFullYear();

/** A span of `milliseconds` in its two largest units: `2 days 3 hours`, `35 minutes`. */
export function span(milliseconds: number): string {
  const minutes = Math.round(milliseconds / minute);
  const wholeDays = Math.floor(minutes / minutesPerDay);
  const hours = Math.floor((minutes % minutesPerDay) / minutesPerHour);
  const rest = minutes % minutesPerHour;
  if (wholeDays > 0) {
    return [counted(wholeDays, 'day'), ...(hours > 0 ? [counted(hours, 'hour')] : [])].join(' ');
  }
  if (hours > 0) {
    return [counted(hours, 'hour'), ...(rest > 0 ? [counted(rest, 'minute')] : [])].join(' ');
  }
  return counted(minutes, 'minute');
}

/** How long `milliseconds` lasted so far: `6 seconds` under a minute, else as `span`. */
export const elapsed = (milliseconds: number): string =>
  milliseconds < minute
    ? counted(Math.max(0, Math.floor(milliseconds / second)), 'second')
    : span(milliseconds);

/** How far ahead `milliseconds` is: `Due now` under a minute, else `In 2 days`. */
export const untilWords = (milliseconds: number): string =>
  milliseconds < minute ? 'Due now' : `In ${span(milliseconds)}`;

/** The amounts the clock moves by, in milliseconds. */
export const durations = {
  minutes: minute,
  hours: minutesPerHour * minute,
  days: minutesPerDay * minute,
} as const;
