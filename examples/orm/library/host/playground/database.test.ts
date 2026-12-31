/**
 * The playground part's host half (database.ts) on a recording base, with no page and no run: its panels, what it
 * describes of a statement, what it publishes of the database as calls settle, and what it answers its panel. Over SQLite in memory,
 * the driver that refuses a read while another writes, so the reading's wait for a transaction's end is seen.
 */

import { recordingCall } from '@istalang/ista/playground/testing';
import { describe, expect, it, vi } from 'vitest';
import { memoryDriver } from '../sqlite-wasm/driver.ts';
import { connectedTo, externNamed, manifestOf, partOver } from './database.test-kit.ts';
import type { DatabaseState, RowsPage } from './shown.ts';

/** The part over a new database in memory, connected to a recording base. */
async function connected(manifest = manifestOf()) {
  const { recording, extern } = connectedTo(partOver(await memoryDriver()), { manifest });
  /** A session's handle, as the program gets one. */
  const session = async () => {
    const asked = recordingCall();
    await extern('connect')('main', asked.call);
    return (asked.resolved[0] as { readonly value: string }).value;
  };
  /** Runs `sql` on `handle`; the call it was made with. */
  const execute = async (handle: string, sql: string, parameters: readonly unknown[] = []) => {
    const { call } = recordingCall();
    await extern('execute')(handle, sql, parameters, call);
    return call;
  };
  const last = () => recording.published.at(-1) as DatabaseState | undefined;
  /** The state once it shows the tables as `totals` says: `notes 2`. */
  const shows = (...totals: readonly string[]) =>
    vi.waitFor(() => {
      const shown = last()?.tables.map(({ name, total }) => `${name} ${total}`);
      if (shown?.join() !== totals.join()) {
        throw new Error(`The tables published are ${String(shown)}, never ${String(totals)}.`);
      }
    });
  return { recording, extern, session, execute, last, shows };
}

const notes = 'create table notes (id integer primary key, author integer, text text)';

describe("the database's playground part", () => {
  it('is a stand-in with two panels beside its host files: its databases under the files, and one in the main area', async () => {
    const { playground } = partOver(await memoryDriver());
    expect(playground).toMatchObject({
      id: 'database',
      panels: [
        {
          id: 'databases',
          title: 'Databases',
          place: { at: 'side', under: 'files' },
          page: '../playground/databases-panel.tsx',
        },
        {
          id: 'database',
          title: 'Database',
          place: { at: 'main', icon: 'database' },
          page: '../playground/database-panel.tsx',
        },
      ],
    });
  });

  // The other two surfaces (docs/arch/playground-plugins.md): the stand-in with no playground, and the real service.
  it('runs a program with no playground: never connected, its externs answer and it tells nobody', async () => {
    const extern = externNamed(partOver(await memoryDriver()).externs);
    const asked = recordingCall();
    await extern('connect')('main', asked.call);
    const [session] = asked.resolved as readonly { readonly value: string }[];
    const execute = (sql: string) =>
      extern('execute')(session?.value, sql, [], recordingCall().call);
    expect(await execute(notes)).toMatchObject({ _type: 'Ok' });
    expect(await execute("insert into notes (text) values ('a')")).toMatchObject({
      _type: 'Ok',
      value: { changed: 1 },
    });
    expect(await execute('select text from notes')).toMatchObject({
      _type: 'Ok',
      value: { rows: [['a']] },
    });
    expect(await execute('insert into nowhere values (1)')).toMatchObject({ _type: 'Err' });
  });

  it('answers the externs the real host answers, which has no playground part', async () => {
    const real = await import('../environment.ts');
    const { externs } = partOver(await memoryDriver());
    expect(new Set(Object.keys(externs))).toEqual(new Set(Object.keys(real.default)));
    expect('playground' in real).toBe(false);
  });

  it("publishes an empty database with the program's schema, the library's own tables left out", async () => {
    const { shows, last } = await connected();
    await shows();
    expect(last()).toMatchObject({ dialect: 'SQLite', tables: [] });
    expect(last()?.declared.map(({ name }) => name)).toEqual(['authors', 'notes']);
    expect(last()?.declared[1]?.columns[0]).toEqual({
      name: 'author',
      type: 'Integer',
      optional: false,
      references: { table: 'authors', column: 'id' },
    });
  });

  it('describes a statement as a line of Logs: its SQL, what it gave, and what refused it', async () => {
    const { session, execute, recording } = await connected();
    const handle = await session();
    const made = await execute(handle, notes);
    const inserted = await execute(handle, 'insert into notes (text) values (?1), (?2)', [
      'a',
      'b',
    ]);
    const read = await execute(handle, 'select text from notes');
    const words = (call: unknown) => recording.described.get(call as never);
    const noMatch = await execute(handle, "select text from notes where text = 'none'");
    expect(words(noMatch)?.result).toBe('no rows read');
    const returned = await execute(handle, 'insert into notes (text) values (?1) returning text', [
      'c',
    ]);
    expect(words(returned)?.result).toBe('1 row written');
    const noneChanged = await execute(handle, "update notes set text = 'z' where text = 'none'");
    expect(words(noneChanged)?.result).toBe('nothing written');
    const refused = await execute(handle, 'insert into nowhere values (1)');
    expect(words(made)).toEqual({
      title: notes,
      noun: 'statement',
      listed: 'logs',
      result: 'nothing written',
    });
    expect(words(inserted)?.result).toBe('2 rows written');
    expect(words(read)?.result).toBe('2 rows read');
    expect(words(refused)).toMatchObject({ failed: true });
    expect(words(refused)?.result).toContain('no such table: nowhere');
    expect(words(read)?.failed).toBeUndefined();
  });

  it('lists every other extern nowhere, as its own plumbing', async () => {
    const { session, recording } = await connected();
    await session();
    const plumbing = [...recording.described.values()].filter(
      (words) => words.listed === 'nowhere',
    );
    expect(plumbing.length).toBeGreaterThan(0);
    expect(plumbing.every(({ title }) => title === undefined)).toBe(true);
  });

  it('publishes each table after a call settled: its columns, the key first, its total and its first page', async () => {
    const { session, execute, shows, last } = await connected();
    const handle = await session();
    await execute(handle, notes);
    await execute(handle, 'insert into notes (text, author) values (?1, ?2)', ['a', 7n]);
    await shows('notes 1');
    expect(last()?.tables[0]).toEqual({
      name: 'notes',
      columns: [
        { name: 'id', type: 'integer', keyed: true, optional: false },
        { name: 'author', type: 'integer', keyed: false, optional: true },
        { name: 'text', type: 'text', keyed: false, optional: true },
      ],
      total: 1,
      rows: [[1, 7, 'a']],
    });
  });

  it('keeps what it published while a transaction is open, and reads again as it ends', async () => {
    const { session, execute, extern, shows, recording } = await connected();
    const handle = await session();
    await execute(handle, notes);
    await shows('notes 0');
    await extern('begin')(handle, recordingCall().call);
    await execute(handle, "insert into notes (text) values ('a')");
    await execute(handle, "insert into notes (text) values ('b')");
    // Each statement was heard, and the database refused each reading: nothing was published of the transaction.
    const before = recording.published.length;
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(recording.published).toHaveLength(before);
    await shows('notes 0');
    await extern('commit')(handle, recordingCall().call);
    await shows('notes 2');
  });

  it('answers a page of rows by a command, in the order of the key, and refuses a table there is none of', async () => {
    const { session, execute, shows, recording, last } = await connected();
    const handle = await session();
    await execute(handle, notes);
    const texts = Array.from({ length: 60 }, (_, at) => `(${at + 1}, 'note ${at + 1}')`);
    await execute(handle, `insert into notes (id, text) values ${texts.join(', ')}`);
    await shows('notes 60');
    expect(last()?.tables[0]?.rows).toHaveLength(25);
    const third = (await recording.command({ kind: 'rows', table: 'notes', page: 2 })) as RowsPage;
    expect(third.total).toBe(60);
    expect(third.rows.map(([id]) => id)).toEqual([51, 52, 53, 54, 55, 56, 57, 58, 59, 60]);
    await expect(recording.command({ kind: 'rows', table: 'gone', page: 0 })).rejects.toThrow(
      "no table 'gone'",
    );
  });

  it('shows a whole number past what a number holds exactly as its digits', async () => {
    const { session, execute, shows, last } = await connected();
    const handle = await session();
    await execute(handle, notes);
    await execute(handle, 'insert into notes (author) values (?1)', [9_007_199_254_740_993n]);
    await shows('notes 1');
    expect(last()?.tables[0]?.rows[0]?.[1]).toBe('9007199254740993');
  });

  it('says so where the build exports no catalog to read the database by', async () => {
    const { last } = await connected(manifestOf({ catalog: false }));
    await vi.waitFor(() => expect(last()?.problem).toContain('no catalog'));
    expect(last()?.tables).toEqual([]);
  });
});
