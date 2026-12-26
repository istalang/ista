/**
 * When a request parses nothing again (parse.ts): a name written at the cursor is read off the tree
 * as it stands, and only a word the grammar may read as more than a name, or a value's name where
 * type arguments may stand, is parsed with the placeholder. That the tree as it stands reads as the
 * placeholder's parse does is held over the corpus (lsp/providers/standing-names.sweep.ts).
 */

import { describe, expect, it } from 'vitest';
import { keywords } from '../../../../compiler/syntax/tokens/words/keywords.ts';
import { cursorOf, programAt } from '../../language-service.test-kit.ts';
import { holderIn, placeholderParse } from './parse.ts';

/** The cursor of `lines`, and its placeholder parse. */
function parsedAt(...lines: readonly string[]) {
  const at = programAt(...lines);
  const cursor = cursorOf(at, at.offset);
  return { cursor, parsed: placeholderParse(cursor) };
}

const generic = ['fn f<A>(x: Int) -> Int: x', ''];

/** What is written around a cursor the placeholder is parsed at, each with what it is. */
const parsedAnyway: readonly (readonly [what: string, written: string])[] = [
  ['nothing', '‸'],
  ['the unnamed `_`', '_‸'],
  ['a contextual word', 'type‸'],
  ['a contextual word', 'from‸'],
  ["a type's name after its leading `_` alone", '_‸Work'],
  ...keywords.map((keyword) => ['a keyword', `${keyword}‸`] as const),
];

describe('the parse a cursor is read from', () => {
  it.each([
    ['alone where a statement starts', ['fn main() -> Int:', '  tot‸', '  1']],
    ['inside itself', ['fn main() -> Int:', '  const total = 1', '  to‸tal']],
    ['going on an expression', ['fn main(count: Int) -> Int: count + co‸']],
    ["cased as a type's among type arguments", [...generic, 'fn main() -> Int: f<In‸>(1)']],
    [
      "cased as a value's under type arguments closed before it",
      ['fn main() -> Array<Int>:', '  li‸', '  [1]'],
    ],
    [
      "cased as a value's after type arguments closed on its line",
      ['fn main() -> Int: f<Int>(co‸)'],
    ],
  ])('is the tree as it stands at a name written %s', (_, lines) => {
    const { cursor, parsed } = parsedAt(...lines);
    expect(parsed.tree).toBe(cursor.tree);
    expect(parsed.chain.at(-1)).toMatchObject({ kind: 'Identifier' });
  });

  it.each(parsedAnyway)('is parsed with the placeholder at %s: %s', (_, written) => {
    const { cursor, parsed } = parsedAt('fn main() -> Int:', `  ${written}`, '  1');
    expect(parsed.tree).not.toBe(cursor.tree);
  });

  it.each([
    'fn main() -> Int: f<in‸>(1)',
    'fn main() -> Int: f<Array<Int>, in‸>(1)',
    'fn main() -> Int: f<Array<Array<Int>>, in‸>(1)',
  ])(
    "is parsed with the placeholder cased as a type's at a value's name among type arguments: %s",
    (line) => {
      const { cursor, parsed } = parsedAt(...generic, line);
      expect(parsed.tree).not.toBe(cursor.tree);
      expect(parsed.chain.map(({ kind }) => kind)).toContain('NamedType');
    },
  );

  it('reads who holds a node off the chain to the placeholder', () => {
    const { parsed } = parsedAt('fn main(count: Int) -> Int: count + co‸');
    const [root, item] = parsed.chain;
    const name = parsed.chain.at(-1);
    expect(root && holderIn(parsed, root)).toBeUndefined();
    expect(item && holderIn(parsed, item)).toBe(root);
    expect(name && holderIn(parsed, name)).toBe(parsed.chain.at(-2));
  });
});
