/**
 * The fields of a line logged, read off the record through a session (log-fields.ts): the values
 * themselves, where the line's JSON says a `Decimal` and a time as texts.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach } from './statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

const moment = 1_798_538_400_000;

const charging = program(
  "from '/std/decimal' import Decimal",
  "from '/std/json' import * as json",
  "from '/std/log' import * as log",
  "from '/std/time' import Time",
  runtimeImport,
  'fn audited(amount: Decimal):',
  '  log.warn("audited", ["amount": amount])',
  'ista async fn charge(owed: Decimal) -> Int:',
  '  log.info("charging", struct{owed, tries: 2})',
  '  1',
  'live async fn main() -> Int:',
  '  const total: Decimal = 84.80',
  `  log.info("charged", struct{total, at: Time{value: ${moment}}, note: "paid"})`,
  '  log.debug("no fields")',
  '  log.write(log.Level.Warn, "written", json.encode(struct{total}))',
  '  audited(total)',
  '  await runtime.once("charge-1") charge(total)',
);

/** The lines `charging` logged once it ran to its end, each by its text. */
async function logged() {
  const session = testing(buildOf(charging));
  await session.startMain();
  const { logs } = await session.ended();
  return new Map(logs.map((line) => [line.text, line]));
}

describe('the fields of a line logged', () => {
  it('are the values the call was given, a Decimal by its digits and a time by its instant', async () => {
    const charged = (await logged()).get('charged');
    expect(charged?.fields).toContain('"total":"84.8"');
    // A struct no declaration names has its fields in its type's own order, as its JSON has.
    expect(Object.keys(JSON.parse(charged?.fields ?? '{}'))).toEqual(['at', 'note', 'total']);
    expect(charged?.recorded).toMatchObject({
      kind: 'struct',
      fields: [
        { name: 'at', value: { kind: 'time', at: moment } },
        { name: 'note', value: 'paid' },
        { name: 'total', value: { kind: 'decimal', text: '84.8' } },
      ],
    });
  });

  it('are read for a line a context logged, told only once it committed', async () => {
    expect((await logged()).get('charging')?.recorded).toMatchObject({
      fields: [
        { name: 'owed', value: { kind: 'decimal', text: '84.8' } },
        { name: 'tries', value: { kind: 'int', text: '2' } },
      ],
    });
  });

  it("are a map as it was given, logged from a function the line's code called", async () => {
    expect((await logged()).get('audited')?.recorded).toMatchObject({
      kind: 'map',
      entries: [['amount', { kind: 'decimal', text: '84.8' }]],
    });
  });

  it('are none for a line logged with no fields, which reads from its JSON', async () => {
    const plain = (await logged()).get('no fields');
    expect(plain).toMatchObject({ fields: '{}' });
    expect(plain?.recorded).toBeUndefined();
  });

  it('are none for a line the program wrote itself, its fields JSON already', async () => {
    const written = (await logged()).get('written');
    expect(written).toMatchObject({ fields: '{"total":"84.8"}' });
    expect(written?.recorded).toBeUndefined();
  });
});
