/**
 * The two readers of a value held to each other on a real program: what a start returned, read
 * from its JSON by the interface's types and from the statement record, is written the same, so
 * no two panels show one value two ways.
 */

import { describe, expect, it } from 'vitest';
import { closedAfterEach } from '../../../src/playground/session/record/statement-record.test-kit.ts';
import { buildOf, program } from '../../../src/playground/testing/fixture.test-kit.ts';
import { recordedWords } from './recorded.ts';
import { written } from './values.ts';

const testing = closedAfterEach();

const pricing = program(
  "from '/std/decimal' import Decimal",
  'enum Shape { Box(width: Int, height: Int), Empty }',
  'struct Priced<T> { zeta: T, total: Decimal, note: String?, late: String?, shape: Shape }',
  'live async fn main() -> Priced<Int>:',
  '  const total: Decimal = 84.80',
  '  const priced = Priced { zeta: 3, total, note: none, late: "late", shape: Shape.Box(width: 2, height: 1) }',
  '  priced',
);

describe('a value read from its JSON and from the record', () => {
  it('is written the same: its name, its fields as declared, a Decimal bare, an optional', async () => {
    const made = buildOf(pricing);
    const session = testing(made);
    await session.startMain();
    const { starts } = await session.until(
      'main to return',
      (viewed) => viewed.starts.get('main')?.result !== undefined,
    );
    const { steps } = await session.done({ kind: 'steps', stream: 'start:main', from: 0, to: 99 });
    const returned = steps.findLast((step) => step.kind === 'return');
    const described = made.kind === 'built' ? made.interface : undefined;
    const start = described?.starts.find(({ key }) => key.includes('main'));
    const fromJson = written(starts.get('main')?.result ?? '', {
      schema: start?.result.schema ?? {},
      types: described?.types.write ?? {},
    });
    expect(fromJson).toBe(
      'Priced{zeta: 3, total: 84.8, note: none, late: "late", shape: Box(width: 2, height: 1)}',
    );
    expect(returned?.kind === 'return' ? recordedWords(returned.value) : undefined).toBe(fromJson);
  });
});
