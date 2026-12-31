/**
 * The two readers of a value held to each other on a real program: a value read from its JSON by
 * the interface's types and from the statement record is written the same, so no two panels
 * show one value two ways. The value is a start's input, which crosses as JSON and is told by
 * the record as the call's first input.
 */

import { describe, expect, it } from 'vitest';
import { closedAfterEach } from '../../../src/playground/session/record/statement-record.test-kit.ts';
import { nameOf } from '../../../src/playground/session/session.test-kit.ts';
import { buildOf, program } from '../../../src/playground/testing/fixture.test-kit.ts';
import { recordedWords } from './recorded.ts';
import { stamp } from './times.ts';
import { written } from './values.ts';

const testing = closedAfterEach();

const pricing = program(
  "from '/std/decimal' import Decimal",
  "from '/std/time' import Time",
  'enum Shape { Box(width: Int, height: Int), Empty }',
  'type State = "paid" | "open"',
  'struct Priced<T>:',
  '  zeta: T',
  '  total: Decimal',
  '  due: Time',
  '  note: String?',
  '  late: String?',
  '  shape: Shape',
  '  state: State',
  'live async fn main() -> Int: 0',
  'live async fn price(priced: Priced<Int>) -> Int: priced.zeta',
);

const given =
  '[{"zeta":3,"total":"84.8","due":"2026-12-29T10:00:00.000Z","note":null,"late":"late","shape":{"_type":"Box","width":2,"height":1},"state":"paid"}]';

describe('a value read from its JSON and from the record', () => {
  it('is written the same: its name, its fields as declared, a Decimal bare, a Time to the minute, an optional, a literal', async () => {
    const made = buildOf(pricing);
    const session = testing(made);
    const described = made.kind === 'built' ? made.interface : undefined;
    const start = described?.starts.find((each) => each.name === 'price');
    const { ran } = await session.done({
      kind: 'start',
      function: start?.key ?? '',
      arguments: given,
    });
    const name = nameOf(ran);
    await session.until('it to return', ({ starts }) => starts.get(name)?.state === 'returned');
    const { steps } = await session.done({
      kind: 'steps',
      stream: `start:${name}`,
      from: 0,
      to: 9,
    });
    const called = steps.find((step) => step.kind === 'call');
    const [input] = (called?.kind === 'call' ? called.inputs : undefined) ?? [];
    const fromJson = written(given.slice(1, -1), {
      schema: start?.parameters[0]?.schema ?? {},
      types: described?.types.read ?? {},
    });
    expect(fromJson).toBe(
      `Priced{zeta: 3, total: 84.8, due: ${stamp(Date.parse('2026-12-29T10:00:00Z'))}, note: none, late: "late", shape: Box(width: 2, height: 1), state: "paid"}`,
    );
    expect(input === undefined ? undefined : recordedWords(input)).toBe(fromJson);
  });
});
