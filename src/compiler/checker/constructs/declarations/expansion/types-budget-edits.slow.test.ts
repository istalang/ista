/**
 * The budget of §8.1 over the types fields name answers an edited program as it answers the same
 * text checked fresh: an edit moving a type past the budget, back within it, or changing a field
 * far down the chain must not leave the answer of the program before it. Twelve levels, since a
 * type is past the budget from eleven levels of doubling on; each check costs about a second, so
 * the slow tier.
 */

import { expect, it } from 'vitest';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { editedProgramOf } from '../../../../compile.test-kit.ts';
import { diagnoseModule } from '../../../../compile.ts';
import { idOf } from '../../../../program/program.test-kit.ts';

const levels = 12;
const main = idOf('main');

/** `W0`..`W12`, each naming the next at two types built from its own argument, then `use`. */
function chained(use: string, doubled = '(T, T)'): string {
  const steps = Array.from({ length: levels }, (_, at) => {
    const pair = at === 5 ? doubled : '(T, T)';
    return `struct W${at}<T> { a: W${at + 1}<${pair}>?, b: W${at + 1}<Array<T>>? }`;
  });
  return [...steps, `struct W${levels}<T> { v: T? }`, use, ''].join('\n');
}

const past = 'fn held(w: W0<Int>?) -> Int: 1';
const within = 'fn held(w: W4<Int>?) -> Int: 1';

/** What a check reports of `text`: each diagnostic's code and where it starts. */
function reported(text: string, original?: string): readonly string[] {
  const program =
    original === undefined
      ? stdProgramOf({ main: text })
      : editedProgramOf({ main: text }, { main: original });
  return diagnoseModule(program, main).diagnostics.map(({ code, span }) => `${code}@${span.start}`);
}

const edits: readonly (readonly [string, string, string])[] = [
  ['a use moved past the budget', chained(within), chained(past)],
  ['a use moved back within it', chained(past), chained(within)],
  ['a field no longer doubling', chained(past), chained(past, 'T')],
];

it.each(edits)('an edit is checked as its text checked fresh: %s', (_, original, text) => {
  expect(reported(text, original)).toEqual(reported(text));
});
