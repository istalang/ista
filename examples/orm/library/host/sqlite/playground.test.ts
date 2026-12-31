/**
 * The host module `ista dev` runs a program with (playground.ts), loaded as a runner loads it: the library's externs
 * on a file in the folder its base gives, its tables published, and nothing of its own on the machine. That the
 * folder is empty at every clean start and removed after is the playground's (the package's thread runner).
 */

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { recordingCall } from '@istalang/ista/playground/testing';
import { expect, it, vi } from 'vitest';
import { databasePath } from '../../library.test-kit.ts';
import { connectedTo, externNamed, manifestOf } from '../playground/database.test-kit.ts';
import type { DatabaseState } from '../playground/shown.ts';

/** The module loaded anew, as a new runner loads it. */
async function loaded() {
  vi.resetModules();
  return await import('./playground.ts');
}

/** A session's handle on `extern`'s database, as the program gets one. */
async function sessionOf(extern: ReturnType<typeof externNamed>) {
  const asked = recordingCall();
  await extern('connect')('main', asked.call);
  const [session] = asked.resolved as readonly { readonly value: string }[];
  return session?.value;
}

it('keeps the database in the folder its base gives, and publishes its tables', async () => {
  const scratch = dirname(databasePath());
  const { default: externs, playground } = await loaded();
  expect(playground).toMatchObject({ id: 'database', panels: [{ id: 'database' }] });
  const { recording, extern } = connectedTo(
    { externs, playground },
    { manifest: manifestOf(), scratch },
  );
  const session = await sessionOf(extern);
  const execute = (sql: string) => extern('execute')(session, sql, [], recordingCall().call);
  expect(await execute('create table notes (id integer primary key)')).toMatchObject({
    _type: 'Ok',
  });
  expect(await execute('insert into notes default values')).toMatchObject({
    _type: 'Ok',
    value: { changed: 1 },
  });
  await vi.waitFor(() => {
    const { tables } = (recording.published.at(-1) ?? {}) as Partial<DatabaseState>;
    expect(tables?.map(({ name, total }) => `${name} ${total}`)).toEqual(['notes 1']);
  });
  expect(existsSync(join(scratch, 'main.db'))).toBe(true);
});

it('refuses to connect to a base that gives no folder, as a page gives none', async () => {
  const { default: externs, playground } = await loaded();
  expect(() => connectedTo({ externs, playground }, { manifest: manifestOf() })).toThrow(
    'a file in the folder a playground gives',
  );
});

// The stand-in headless (docs/arch/playground-plugins.md, "Three surfaces of one stand-in"): `ista run playground`.
it('answers a program run with no playground, which never connects it', async () => {
  const { default: externs } = await loaded();
  const extern = externNamed(externs);
  const session = await sessionOf(extern);
  const execute = (sql: string) => extern('execute')(session, sql, [], recordingCall().call);
  expect(await execute('create table notes (id integer primary key)')).toMatchObject({
    _type: 'Ok',
  });
  expect(await execute('insert into notes default values')).toMatchObject({
    _type: 'Ok',
    value: { changed: 1 },
  });
});
