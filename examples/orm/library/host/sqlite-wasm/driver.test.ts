/** The WebAssembly SQLite driver: what every driver promises, on a database in memory. */
import { expect, it } from 'vitest';
import { whenTestDone } from '../../../../../test/teardowns.ts';
import { failing, testDriver } from '../driver.test-kit.ts';
import { testSqliteEngine } from '../sqlite/engine.test-kit.ts';
import { memoryDriver } from './driver.ts';

testDriver({
  name: 'SQLite in WebAssembly',
  database: async () => {
    const driver = await memoryDriver();
    whenTestDone(() => driver.close());
    // One database in memory is one driver: every connection of it is another caller's.
    return () => driver;
  },
  int: 'integer',
  mark: (position) => `?${position}`,
  constraints: {
    key: 'item.id',
    unique: 'item.name',
    notNull: 'item.size',
    check: 'size > 0',
    foreignKey: '',
  },
});

testSqliteEngine('SQLite in WebAssembly', () => memoryDriver());

it('refuses a read while another writes, as busy', async () => {
  const driver = await memoryDriver({ timeout: 20 });
  const [writer, reader] = await Promise.all([driver.connect(), driver.connect()]);
  await writer.execute('create table item (id integer primary key)', []);
  await writer.begin();
  await writer.execute('insert into item values (1)', []);
  await expect(reader.execute('select * from item', [])).rejects.toEqual(failing({ kind: 'busy' }));
  await writer.commit();
  expect((await reader.execute('select * from item', [])).rows).toEqual([[1n]]);
});
