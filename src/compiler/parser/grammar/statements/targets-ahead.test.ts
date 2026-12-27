/**
 * Whether further targets follow a statement's first expression is decided by tokens before any is
 * parsed (statement.ts), so a comma after a one-line body costs no second reading of what follows
 * it. The work is counted in expressions parsed, never in time: twice the items take about twice
 * the expressions, in every shape where a guess once doubled them.
 */

import { describe, expect, it, vi } from 'vitest';
import { createSourceText } from '../../../../foundation/text/source-text.ts';
import { scan } from '../../../scanner/scan.ts';
import { createParser } from '../index.ts';

/** How many expressions parsing `text` as one statement reads; no number where it reports. */
function expressionsReadIn(text: string): number {
  const source = createSourceText('test.ista', text);
  const parser = createParser(source, scan(source));
  const read = vi.spyOn(parser, 'expression');
  parser.statement();
  return parser.diagnostics.length === 0 ? read.mock.calls.length : Number.NaN;
}

const literalBodies = (items: number): string =>
  `r = [${Array.from({ length: items }, (_, at) => `if c: ${at} else: ${at + 1}`).join(', ')}]`;

const nameBodies = (items: number): string =>
  `r = [${Array.from({ length: items }, () => 'if c: a else: b').join(', ')}]`;

const nested = (depth: number): string =>
  `r = ${'f(if c: a else: b, '.repeat(depth)}x${')'.repeat(depth)}`;

describe('inline ifs one after another are read in work linear in their count', () => {
  it.each([
    ['literal bodies', literalBodies],
    ['bodies that are names', nameBodies],
  ])('%s', (_, textOf) => {
    expect(expressionsReadIn(textOf(1200))).toBeLessThan(2.1 * expressionsReadIn(textOf(600)));
  });

  it('nested in the arguments of calls', () => {
    expect(expressionsReadIn(nested(32))).toBeLessThan(2.1 * expressionsReadIn(nested(16)));
  });
});
