/**
 * Further targets after a statement's first expression are guessed only where an assignment stands
 * ahead with no body before it (statement.ts `targetsAhead`).
 *
 * - **Nothing a guess would read is refused**: an expression stands after a comma as it stands
 *   first, where no look ahead decides (statements.test.ts holds the forms a target is written in).
 * - **A comma after a one-line body costs no second reading of what follows it.** The work is
 *   counted in expressions parsed, never in time: twice the items take about twice the
 *   expressions, in every shape where a guess once doubled them.
 */

import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { parseAs, parserOf } from '../../parse.test-kit.ts';
import { operatorTree, printFull, printMinimal } from '../expressions/precedence.test-kit.ts';

/** Whether `text`, a statement, reads as an assignment to several targets. */
function readsSeveralTargets(text: string): boolean {
  const { node } = parseAs('statement', text);
  return node.kind === 'Assignment' && node.targets.length > 1;
}

describe('several targets', () => {
  it('take an operator expression after a comma where they take it first', () => {
    fc.assert(
      fc.property(operatorTree, fc.constantFrom(printFull, printMinimal), (tree, print) => {
        const written = print(tree);
        expect(readsSeveralTargets(`a, ${written} = v`)).toBe(
          readsSeveralTargets(`${written}, a = v`),
        );
      }),
    );
  });
});

/** How many expressions parsing `text` as one statement reads; no number where it reports. */
function expressionsReadIn(text: string): number {
  const parser = parserOf(text);
  const read = vi.spyOn(parser, 'expression');
  parser.statement();
  return parser.diagnostics.length === 0 ? read.mock.calls.length : Number.NaN;
}

const inList = (item: (at: number) => string) => (items: number) =>
  `r = [${Array.from({ length: items }, (_, at) => item(at)).join(', ')}]`;

/** `[if x as fn(): 0, …, if x as fn(): y = 1]`: an assignment stands ahead of every item. */
const asFnTypes = (items: number): string =>
  `r = [${'if x as fn(): 0, '.repeat(items - 1)}if x as fn(): y = 1]`;

/** `if c: a else: b, f(if c: a else: b, f(…))`, a statement that is an inline `if` itself. */
const nested = (depth: number): string =>
  `${'if c: a else: b, f('.repeat(depth)}x${')'.repeat(depth)}`;

describe('inline ifs one after another are read in work linear in their count', () => {
  it.each([
    ['literal bodies in a list', inList((at) => `if c: ${at} else: ${at + 1}`), 600],
    ['bodies that are names in a list', inList(() => 'if c: a else: b'), 600],
    ['a `fn` type before each body, an assignment in the last', asFnTypes, 600],
    ['nested in the arguments of calls', nested, 16],
  ])('%s', (_, textOf, size) => {
    expect(expressionsReadIn(textOf(2 * size))).toBeLessThan(2.1 * expressionsReadIn(textOf(size)));
  });
});
