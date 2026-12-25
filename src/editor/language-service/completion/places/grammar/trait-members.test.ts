/**
 * Completion in a trait's body, where a member starts with a requirement's words or an associated
 * type's and never with a name, since a trait has no fields (§8.2).
 */

import { expect, it } from 'vitest';
import { completionNamesAt } from '../../../language-service.test-kit.ts';

it.each([
  ['alone', ['trait T:', '  ‸']],
  ['begun after another', ['trait T:', '  fn f(self: Self)', '  t‸']],
  ['after a comma, in braces', ['trait T { fn f(self: Self), ‸ }']],
  ['after a comma, on a line', ['trait T:', '  fn f(self: Self), ‸']],
  ['after an annotation', ['trait T:', '  @Doc ‸']],
])(
  "completion offers a trait's member what a requirement or an associated type starts with, %s",
  (_title, lines) => {
    expect(completionNamesAt(...lines)).toEqual([
      'type',
      'fn',
      'confined',
      'live',
      'ista',
      'async',
    ]);
  },
);

it.each(['size: ‸', 'size: Int ‸'])(
  "completion offers no member's start after the colon of a field a trait can't have, at `%s`",
  (member) => {
    const offers = completionNamesAt('trait T:', `  ${member}`);
    expect(offers).not.toContain('fn');
    expect(offers).not.toContain('type');
  },
);

it.each([
  ['in braces', ['trait T { fn f(self: Self), ista ‸ }']],
  ['on a line', ['trait T:', '  fn f(self: Self), ista ‸']],
])(
  'completion offers what goes on after a kind starting a member after a comma, %s',
  (_title, lines) => {
    expect(completionNamesAt(...lines)).toEqual(['fn', 'async']);
  },
);
