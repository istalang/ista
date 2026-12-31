/**
 * A value of the statement record as a page reads it, through a session: what the Definition
 * alone doesn't say of it, a struct's fields in the order its declaration writes them and a
 * `Decimal` by its digits.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach, named } from './statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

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

const moment = 1_798_538_400_000;

/** `main` holding a `Time` in `at`, of the type the first line gives the name. */
const timed = (first: string) =>
  program(first, 'live async fn main() -> Int:', `  const at = Time{value: ${moment}}`, '  0');

/** What `main` of `source` left in `at`. */
async function atOf(source: ReturnType<typeof program>) {
  const session = testing(buildOf(source));
  await session.startMain();
  await session.until('main to return', ({ starts }) => starts.get('main')?.state === 'returned');
  const { steps } = await session.done({ kind: 'steps', stream: 'start:main', from: 0, to: 99 });
  return named(steps.flatMap((step) => (step.kind === 'statement' ? step.changed : []))).at;
}

describe('a time of the record', () => {
  it("is the std's `Time` by its milliseconds", async () => {
    expect(await atOf(timed("from '/std/time' import Time"))).toEqual({ kind: 'time', at: moment });
  });

  it("is no struct of a program's own that is named alike", async () => {
    expect(await atOf(timed('struct Time { value: Int }'))).toMatchObject({
      kind: 'struct',
      type: 'Time',
    });
  });
});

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
