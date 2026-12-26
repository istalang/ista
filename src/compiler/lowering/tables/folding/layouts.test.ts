/**
 * Folding across layouts: a generic's code is alike however many members an instantiation's `T`
 * has, so those instances share one entry, and each still gives what its own concrete code would.
 *
 * - **Unions:** over `T?`, or over a union of literals taken as `String`.
 * - **Optionals** (docs/work/bundle-shrink/plan.md § P2c): taking a `T?` apart, widening into it
 *   or nesting it, whether `T` is a 2- or 3-member union or itself optional: `T?` as the argument,
 *   a `case found` binding, and `T??`.
 */

import { describe, expect, it } from 'vitest';
import { programRunning } from '../../../../../test/main-programs.test-kit.ts';
import { definitionOf, mainGives } from '../../../../../test/main-runs.test-kit.ts';
import { longTestTimeout } from '../../../../../test/timeouts.ts';
import { lines } from '../../../parser/parse.test-kit.ts';
import { entriesNamed, sharedEntries } from './folding.test-kit.ts';

const literals = ['type Two = "a" | "b"', 'type Three = "x" | "y" | "z"'];

/** Generics instantiated at unions differing in member count, what calls them, and what `main` gives. */
const layouts = [
  {
    layout: 'union',
    generics: ['present', 'widened', 'spelled'],
    declarations: lines(
      ...literals,
      'fn twoOf() -> Two: "b"',
      'fn threeOf() -> Three: "z"',
      'fn present<T>(value: T?) -> Bool: if value is None: false else: true',
      'fn widened<T>(value: T, keep: Bool) -> T?: if keep: value else: none',
      'fn spelled<C: { [_]: Int }>(cases: C, key: (keyof(C))?) -> String:',
      '  const named: String? = key',
      '  named ?? "-"',
    ),
    // Each at a 2-member and a 3-member union, and `present`, `widened` at `Int`.
    body: lines(
      'const two = twoOf()',
      'const three = threeOf()',
      '[',
      '  `${present(widened(two, true))} ${present(widened(three, false))} ${present(widened(1, true))}`,',
      '  `${spelled(struct{a: 1, b: 2}, "b")} ${spelled(struct{x: 1, y: 2, z: 3}, "z")} ${spelled(struct{x: 1, y: 2, z: 3}, none)}`,',
      ']',
    ),
    gives: ['true false true', 'b z -'],
  },
  {
    layout: 'optional',
    generics: ['orElse', 'widened', 'rewrap'],
    declarations: lines(
      ...literals,
      'fn orElse<T>(value: T?, fallback: T) -> T:',
      '  match value:',
      '    case None: fallback',
      '    case found: found',
      'fn widened<T>(value: T, keep: Bool) -> T?: if keep: value else: none',
      'fn rewrap<T>(value: T?, keep: Bool) -> T??: if keep: value else: none',
      'fn twoOf(v: Two?, keep: Bool) -> String: `${orElse<Two>(v, "a")} ${widened(v, keep) is None} ${rewrap(v, keep) is None}`',
      'fn threeOf(v: Three?, keep: Bool) -> String: `${orElse<Three>(v, "x")} ${widened(v, keep) is None} ${rewrap(v, keep) is None}`',
    ),
    body: lines(
      '[',
      '  twoOf("b", true), twoOf(none, true), twoOf("a", false),',
      '  threeOf("z", true), threeOf(none, true), threeOf("y", false),',
      ']',
    ),
    gives: [
      'b false false',
      'a true true',
      'a true true',
      'z false false',
      'x true true',
      'y true true',
    ],
  },
];

describe.each(layouts)(
  'folding across $layout layouts',
  ({ generics, declarations, body, gives }) => {
    it('shares one entry among instances whose T has 2 or 3 members', {
      timeout: longTestTimeout,
    }, () => {
      const definition = definitionOf(programRunning('Array<String>', body, declarations));
      const shared = sharedEntries(definition);
      for (const generic of generics) {
        const named = entriesNamed(definition, `/pkg/main.${generic}<`);
        const ofLiterals = named.filter((name) => !name.includes('Int'));
        expect(ofLiterals, generic).toHaveLength(1);
        expect(shared.get(ofLiterals[0] ?? ''), generic).toBeGreaterThanOrEqual(2);
      }
    });

    it('gives what each instance’s own code gives', async () => {
      expect(await mainGives('Array<String>', body, declarations)).toEqual(gives);
    });
  },
);
