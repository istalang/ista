/**
 * The host module `ista dev` runs a program with (playground.ts), loaded as a runner loads it: the library's externs
 * on a scratch file, its tables published, and the same file empty again whenever the module is loaded anew, which is
 * a clean start.
 */

import { recordingBase, recordingCall } from '@istalang/ista/playground/testing';
import { expect, it, vi } from 'vitest';
import { manifestOf } from '../playground/database.test-kit.ts';
import type { DatabaseState } from '../playground/shown.ts';

/** The module loaded anew, as a new runner loads it, connected to a recording base. */
async function loaded() {
  vi.resetModules();
  const { default: externs, playground } = await import('./playground.ts');
  const recording = recordingBase({ manifest: manifestOf() });
  playground.connect?.(recording.base);
  const extern = (name: string) =>
    Object.entries(externs).find(([key]) => key.includes(`.${name}(`))?.[1] as unknown as (
      ...given: unknown[]
    ) => unknown;
  const asked = recordingCall();
  await extern('connect')('main', asked.call);
  const [session] = asked.resolved as readonly { readonly value: string }[];
  const execute = (sql: string) => extern('execute')(session?.value, sql, [], recordingCall().call);
  /** Waits for the part to publish the tables as `totals` says: `notes 1`. */
  const shows = (...totals: readonly string[]) =>
    vi.waitFor(() => {
      const { tables } = (recording.published.at(-1) ?? {
        tables: undefined,
      }) as Partial<DatabaseState>;
      const shown = tables?.map(({ name, total }) => `${name} ${total}`);
      if (shown?.join() !== totals.join()) {
        throw new Error(`The tables published are ${String(shown)}, never ${String(totals)}.`);
      }
    });
  return { execute, playground, shows };
}

it('runs the program on a scratch file that every load of the module empties', async () => {
  const first = await loaded();
  expect(first.playground).toMatchObject({ id: 'database', panels: [{ id: 'database' }] });
  expect(await first.execute('create table notes (id integer primary key)')).toMatchObject({
    _type: 'Ok',
  });
  expect(await first.execute('insert into notes default values')).toMatchObject({
    _type: 'Ok',
    value: { changed: 1 },
  });
  await first.shows('notes 1');
  const again = await loaded();
  await again.shows();
  // The table is gone with the file: the statement that made it runs again, and the table is empty.
  expect(await again.execute('create table notes (id integer primary key)')).toMatchObject({
    _type: 'Ok',
  });
  expect(await again.execute('select id from notes')).toMatchObject({
    _type: 'Ok',
    value: { rows: [] },
  });
  await again.shows('notes 0');
});
