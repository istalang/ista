/**
 * What every engine of SQLite promises beyond what every driver does (../driver.test-kit.ts): how a value goes in and
 * comes out by its kind, and that a text or parameters a statement can't take are the statement's refusal. SQLite's
 * own, since it keeps a value as the kind it was bound as, where another database types a parameter by the statement.
 */

import { expect, it } from 'vitest';
import { failing } from '../driver.test-kit.ts';
import type { Driver } from '../driver.ts';

/** Declares the tests of the engine `name`, over a driver of a new database each. */
export function testSqliteEngine(name: string, driver: () => Driver | Promise<Driver>): void {
  const connected = async () => (await driver()).connect();
  const invalid = failing({ kind: 'invalid', message: expect.any(String) });

  it(`${name} gives a float as a number, a whole one too, and an integer past 2^53 exact`, async () => {
    const connection = await connected();
    expect((await connection.execute('select 1.5, 3.0, 9007199254740993', [])).rows).toEqual([
      [1.5, 3, 9007199254740993n],
    ]);
  });

  it(`${name} takes a number as a float, a whole one too, and a bigint as an integer`, async () => {
    const connection = await connected();
    // An integer halves to an integer, so the division tells which of the two a parameter was bound as.
    expect((await connection.execute('select ?1 / 2, ?2 / 2, ?3 / 2', [3, 3.5, 3n])).rows).toEqual([
      [1.5, 1.75, 1n],
    ]);
  });

  it.each(['', '  ;', '-- only a comment'])(
    `${name} refuses a text holding no statement as invalid: "%s"`,
    async (text) => {
      const connection = await connected();
      await expect(connection.execute(text, [])).rejects.toEqual(invalid);
    },
  );

  it(`${name} refuses a parameter its statement has no place for as invalid`, async () => {
    const connection = await connected();
    await expect(connection.execute('select ?1', [1, 2])).rejects.toEqual(invalid);
  });
}
