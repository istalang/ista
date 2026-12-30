/**
 * A value of the statement record as a page reads it, through a session: what the Definition
 * alone doesn't say of it, a struct's fields in the order its declaration writes them and a
 * `Decimal` by its digits.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { buildOf, program } from '../../testing/fixture.test-kit.ts';
import { closedAfterEach, named } from './statement-record.test-kit.ts';

const testing = closedAfterEach();

const deciding = program(
  "from '/std/decimal' import Decimal",
  runtimeImport,
  "from '/std/runtime' import Runtime",
  'struct Decision { zeta: Bool, by: String, note: String? }',
  'enum Shape:',
  '  Box(width: Int, height: Int, depth: Int)',
  'live async fn main() -> Int:',
  '  const decision = Decision { zeta: true, by: "omid", note: none }',
  '  const box = Shape.Box(width: 3, height: 2, depth: 1)',
  '  const total: Decimal = 84.80',
  '  const owed: Decimal = -0.05',
  '  const whole: Decimal = 1200',
  '  const store = await Runtime.open(runtime.hostStore())',
  '  0',
);

describe('a value of the record', () => {
  it('has its fields as declared, a Decimal as its digits and a shared struct by its name', async () => {
    const session = testing(buildOf(deciding));
    await session.startMain();
    await session.until('main to return', ({ starts }) => starts.get('main')?.state === 'returned');
    const { steps } = await session.done({ kind: 'steps', stream: 'start:main', from: 0, to: 99 });
    const changed = named(steps.flatMap((step) => (step.kind === 'statement' ? step.changed : [])));
    expect(changed.decision).toMatchObject({
      kind: 'struct',
      fields: [{ name: 'zeta' }, { name: 'by' }, { name: 'note' }],
    });
    expect(changed.box).toMatchObject({
      variant: 'Box',
      fields: [{ name: 'width' }, { name: 'height' }, { name: 'depth' }],
    });
    expect([changed.total, changed.owed, changed.whole]).toMatchObject([
      { kind: 'decimal', text: '84.8' },
      { text: '-0.05' },
      { text: '1200' },
    ]);
    expect(changed.store).toMatchObject({
      kind: 'shared',
      value: { kind: 'struct', type: 'Runtime' },
    });
  });
});
