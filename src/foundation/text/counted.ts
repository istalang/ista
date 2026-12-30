/**
 * A count with the thing counted, in English, for what a person reads: one home for the plural,
 * so no message spells it again. Two forms, each where it reads right: a figure beside a thing
 * (`1 row`, `3 calls`: a badge, a span of time) and a count within a sentence (`one error`).
 * Only a thing whose plural adds an `s`.
 */

/** `thing` as `count` of it are named: `row` for one, `rows` for any other count. */
export const things = (count: number, thing: string): string => (count === 1 ? thing : `${thing}s`);

/** `count` of `thing` as a figure: `1 row`, `2 rows`. */
export const counted = (count: number, thing: string): string => `${count} ${things(count, thing)}`;

/** `count` of `thing` within a sentence: `one error`, `2 errors`. */
export const countedInWords = (count: number, thing: string): string =>
  `${count === 1 ? 'one' : count} ${things(count, thing)}`;
