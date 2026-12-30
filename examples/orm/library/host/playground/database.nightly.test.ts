/**
 * The playground part (database.ts) over a real Postgres: the part names no database
 * (docs/work/playground/plan.md § P3, "the library depending on no particular database"), so what it shows of SQLite
 * it shows of the other dialect, by that dialect's catalog as a real build of the shop exports it and by the same
 * plain `select`s. Its other tests run on SQLite alone (database.test.ts); a night's, since it needs a server.
 */

import { recordingBase, recordingCall } from '@istalang/ista/playground/testing';
import { expect, it, vi } from 'vitest';
import { pageProgram } from '../../../../../playground/web/session/page-program.ts';
import { longTestTimeout } from '../../../../../test/timeouts.ts';
import { shop } from '../../../page/shop-example.ts';
import { postgresServer } from '../postgres/server.test-kit.ts';
import { playgroundDatabase } from './database.ts';
import type { DatabaseState, RowsPage } from './shown.ts';

const server = await postgresServer();

const wroteThirty = /^30 rows changed, [\d.]+ ms$/u;

/** The interface of the shop's playground program, built as a page builds it. */
function shopInterface() {
  const { build } = pageProgram(shop.text, shop.files).built();
  if (build.kind !== 'built') {
    throw new Error('The shop did not build.');
  }
  return build.interface;
}

it("publishes a Postgres database's tables by the catalog the build exports, and answers a page of rows", {
  timeout: longTestTimeout,
}, async () => {
  const { externs, playground } = playgroundDatabase(await server.newDriver());
  const recording = recordingBase({ manifest: shopInterface() });
  playground.connect?.(recording.base);
  const extern = (name: string) =>
    Object.entries(externs).find(([key]) => key.includes(`.${name}(`))?.[1] as unknown as (
      ...given: unknown[]
    ) => unknown;
  const asked = recordingCall();
  await extern('connect')('main', asked.call);
  const [session] = asked.resolved as readonly { readonly value: string }[];
  const execute = async (sql: string) => {
    const { call } = recordingCall();
    expect(await extern('execute')(session?.value, sql, [], call)).toMatchObject({ _type: 'Ok' });
    return call;
  };
  await execute('create table notes (text text, id bigint primary key)');
  const inserted = await execute(
    "insert into notes (id, text) select n, 'note ' || n from generate_series(1, 30) n",
  );
  expect(recording.described.get(inserted as never)?.result).toMatch(wroteThirty);

  const last = () => recording.published.at(-1) as DatabaseState | undefined;
  await vi.waitFor(() => expect(last()?.tables[0]?.total).toBe(30), { timeout: 10_000 });
  expect(last()?.problem).toBeUndefined();
  expect(last()?.dialect).toBe('Postgres');
  // The program's schema is the build's, whatever the database holds.
  expect(last()?.declared.map(({ name }) => name)).toEqual([
    'customers',
    'order_lines',
    'orders',
    'products',
  ]);
  const [notes] = last()?.tables ?? [];
  expect(notes?.name).toBe('notes');
  expect(notes?.columns).toEqual([
    { name: 'id', type: 'bigint', keyed: true, optional: false },
    { name: 'text', type: 'text', keyed: false, optional: true },
  ]);
  expect(notes?.rows).toHaveLength(25);
  expect(notes?.rows[0]).toEqual([1, 'note 1']);

  const second = (await recording.command({ kind: 'rows', table: 'notes', page: 1 })) as RowsPage;
  expect(second.total).toBe(30);
  expect(second.rows.map(([id]) => id)).toEqual([26, 27, 28, 29, 30]);
});
