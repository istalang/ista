/**
 * A date and time as a person types one into the clock: `2027-01-04 09:00`, in UTC, the time left
 * out meaning midnight.
 */

const dateTyped =
  /^(?<year>\d{4})-(?<month>\d\d)-(?<day>\d\d)(?:[ T](?<hour>\d\d):(?<minute>\d\d))?$/u;

/** The time `typed` names, as `2027-01-04 09:00` in UTC; undefined where it names none. */
export function timeTyped(typed: string): number | undefined {
  const { year, month, day, hour = '0', minute = '0' } = dateTyped.exec(typed.trim())?.groups ?? {};
  return year === undefined
    ? undefined
    : Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
}
