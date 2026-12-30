/**
 * How the page writes a time (the canvas, Words): a day and a clock time, the year only where it
 * differs from the year the playground's clock started in, and a span in its two largest units.
 *
 * - **In the person's own zone, never UTC:** the clock starts at the real time, and a person
 *   reads it against their own watch. The program's clock knows no zone, so the zone is the
 *   page's alone, here: every time written and every time typed (`timeTyped`) goes through this
 *   module. A test pins the zone (vitest.config.ts, browser.test-kit.ts).
 * - Never rounded to "about": a span says its days and hours, or its hours and minutes.
 */

import { counted } from '@istalang/ista/playground';

/** A second, in milliseconds. */
export const second = 1000;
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
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** The day of `time`, `Tue 29 Dec`, with its year unless it is `year`. */
export function dayOf(time: number, year?: number): string {
  const date = new Date(time);
  const own = date.getFullYear();
  const day = `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
  return own === year ? day : `${day} ${own}`;
}

/** `time` as a day and a clock time; `year` is the year that goes without saying. */
export function dayAndTime(time: number, year?: number): string {
  return `${dayOf(time, year)}, ${clockTime(time)}`;
}

/** `time` as a ruler labels it: `29 Dec, 10:00`, the weekday left to where there is room for it. */
export function monthDayAndTime(time: number): string {
  const date = new Date(time);
  return `${date.getDate()} ${months[date.getMonth()]}, ${clockTime(time)}`;
}

/** A time as a database or a log writes one, to the minute: `2026-12-29 10:00`. */
export function stamp(time: number): string {
  const date = new Date(time);
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return `${day.map(twoDigits).join('-')} ${clockTime(time)}`;
}

/** The year of `time`. */
export const yearOf = (time: number): number => new Date(time).getFullYear();

const dateTyped =
  /^(?<year>\d{4})-(?<month>\d\d)-(?<day>\d\d)(?:[ T](?<hours>\d\d):(?<minutes>\d\d))?$/u;

/** How a person types a date and time, as `timeTyped` reads it. */
export const TIME_TYPED_FORM = 'yyyy-mm-dd hh:mm';

/**
 * The time `typed` names, as `2027-01-04 09:00`, the time left out meaning midnight; undefined
 * where it names none.
 */
export function timeTyped(typed: string): number | undefined {
  const {
    year,
    month,
    day,
    hours = '0',
    minutes = '0',
  } = dateTyped.exec(typed.trim())?.groups ?? {};
  return year === undefined
    ? undefined
    : new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hours),
        Number(minutes),
      ).getTime();
}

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

/**
 * How far ahead `milliseconds`, above none, is: `In 2 seconds` under a minute, else `In 2 days`.
 * A part of a second is one: what is ahead never reads `In 0 seconds`.
 */
export function aheadWords(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / second);
  return `In ${seconds * second < minute ? counted(seconds, 'second') : span(seconds * second)}`;
}

/** The amounts the clock moves by, in milliseconds. */
export const durations = {
  minutes: minute,
  hours: minutesPerHour * minute,
  days: minutesPerDay * minute,
} as const;
