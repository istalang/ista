/**
 * Further targets after a statement's first expression are guessed only where an assignment stands
 * ahead with no body before it (statement.ts `targetsAhead`).
 *
 * - **Nothing a guess would read is refused**: any text reads as several targets exactly where the
 *   guess made at every comma succeeds, which the tests make themselves, over operator expressions
 *   and over soups of the tokens that matter here.
 * - **A comma after a one-line body costs no second reading of what follows it.** The work is
 *   counted in expressions parsed, never in time: twice the items take about twice the
 *   expressions, in every shape where a guess once doubled them.
 */

import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { soupOf } from '../../../../../test/soup.ts';
import { createSourceText } from '../../../../foundation/text/source-text.ts';
import { scan } from '../../../scanner/scan.ts';
import { isAssignmentOperator } from '../../../syntax/expressions/operators/assignments.ts';
import type { Parser } from '../../parser.ts';
import { operatorTree, printFull, printMinimal } from '../expressions/precedence.test-kit.ts';
import { createParser } from '../index.ts';

function parserOf(text: string): Parser {
  const source = createSourceText('test.ista', text);
  return createParser(source, scan(source));
}

/** Whether `text`, a statement, reads as an assignment to several targets. */
function readsSeveralTargets(text: string): boolean {
  const statement = parserOf(text).statement();
  return statement.kind === 'Assignment' && statement.targets.length > 1;
}

/** Whether the guess of further targets, made after the first expression of `text`, succeeds. */
function guessSucceeds(text: string): boolean {
  const parser = parserOf(text);
  parser.expression();
  const guessed = parser.speculate(() => {
    let targets = 0;
    while (parser.cursor.eat(',') !== undefined) {
      parser.expression();
      targets += 1;
    }
    return targets > 0 && isAssignmentOperator(parser.cursor.kind) ? true : undefined;
  });
  return guessed === true;
}

describe('several targets are read exactly where a guess at the comma succeeds', () => {
  it('after an operator expression', () => {
    fc.assert(
      fc.property(operatorTree, fc.constantFrom(printFull, printMinimal), (tree, print) => {
        const text = `a, ${print(tree)} = v`;
        expect(readsSeveralTargets(text)).toBe(guessSucceeds(text));
      }),
    );
  });

  const fragments = [
    'b',
    't.0.1',
    'f(x)',
    'Box<Int?>{v}',
    'Map<K, V>>',
    'if c: x',
    'else: y',
    'fn x: x',
    'match m:',
    '(',
    ')',
    '[',
    ']',
    '{',
    '}',
    '<',
    '>',
    ':',
    '=',
    '+=',
    '==',
    '?',
    '!',
    '+',
    '"s"',
  ];

  it('in a soup of what targets, bodies and brackets are written with', () => {
    fc.assert(
      fc.property(soupOf(fragments, [' ', ', ', ''], 12), (soup) => {
        const text = `a, ${soup}`;
        expect(readsSeveralTargets(text)).toBe(guessSucceeds(text));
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

/** `if c: a else: b, f(if c: a else: b, f(…))`, a statement that is an inline `if` itself. */
const nested = (depth: number): string =>
  `${'if c: a else: b, f('.repeat(depth)}x${')'.repeat(depth)}`;

describe('inline ifs one after another are read in work linear in their count', () => {
  it.each([
    ['literal bodies in a list', inList((at) => `if c: ${at} else: ${at + 1}`), 600],
    ['bodies that are names in a list', inList(() => 'if c: a else: b'), 600],
    ['nested in the arguments of calls', nested, 16],
  ])('%s', (_, textOf, size) => {
    expect(expressionsReadIn(textOf(2 * size))).toBeLessThan(2.1 * expressionsReadIn(textOf(size)));
  });
});
