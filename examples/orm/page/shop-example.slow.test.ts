/**
 * The shop as a page's example (shop-example.ts): its program builds as a page builds it, among the files the example
 * gives, and its `main`, started as a page starts it on the library's host for a page, migrates the database in memory
 * and sells once, the playground part publishing what it holds.
 *
 * Slow: the library is a hundred modules to build, and the session reads the record of every statement of them.
 */

import { exampleBuild } from 'ista-playground/web/page-program';
import { bundleImport } from 'ista-playground/web/runner-host';
import { expect, it } from 'vitest';
import { ownStarts } from '../../../src/playground/build/own-starts.ts';
import type { View } from '../../../src/playground/page/view.ts';
import { pairedRunner } from '../../../src/playground/runner/paired-runner.test-kit.ts';
import { sessionTest } from '../../../src/playground/session/session.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import type { DatabaseState } from '../library/host/playground/shown.ts';
import { hosts } from './hosts.ts';
import { shop } from './shop-example.ts';

/** The view once its run ended, however long the test's own limit lets it take. */
const ended = (view: View) =>
  new Promise<ReturnType<View['get']>>((resolve) => {
    const stop = view.subscribe(() => {
      if (view.get().run?.life === 'ended') {
        stop();
        resolve(view.get());
      }
    });
  });

it('builds the shop as a page builds it and runs it to its receipt, its tables published', {
  timeout: longTestTimeout,
}, async () => {
  const build = exampleBuild(shop);
  expect(build.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
  if (build.kind !== 'built') {
    throw new Error('The shop did not build.');
  }
  // Of the hundreds a host may start, the library's own among them, a person is offered the shop's.
  expect(build.interface.starts.length).toBeGreaterThan(100);
  expect(ownStarts(build.interface).map(({ key }) => key)).toEqual([
    '/pkg/main.main()',
    '/pkg/purchase.buy(String, /std/prelude.Array</pkg/purchase.Wanted>)',
    '/pkg/purchase.demo()',
  ]);
  const { startMain, until, close, view } = sessionTest(build, {
    runners: () => pairedRunner(bundleImport(hosts)),
  });
  whenTestDone(close);
  await until('the build to be taken', ({ build: shown }) => shown?.taken !== undefined);
  expect(view.get().run?.refused).toBeUndefined();
  await startMain();
  const { starts, standIns } = await ended(view);
  expect(starts.get('main')).toMatchObject({ state: 'returned' });
  // The receipt `main` gives: its order, and its total as the decimal it is.
  const receipt = JSON.stringify(starts.get('main')?.returned);
  expect(receipt).toContain('{"name":"order","value":{"kind":"int","text":"1"}}');
  expect(receipt).toContain('{"name":"total","value":{"kind":"decimal","text":"84.8"}}');
  const state = standIns.get('database')?.state as DatabaseState | undefined;
  expect(state?.declared.map(({ name }) => name)).toEqual([
    'customers',
    'order_lines',
    'orders',
    'products',
  ]);
  // The catalog's rows are read by place (database.ts `columnsRead`): the library's own SQL gives them so.
  expect(state?.tables.find(({ name }) => name === 'customers')?.columns).toEqual([
    { name: 'id', type: 'integer', keyed: true, optional: false },
    { name: 'email', type: 'text', keyed: false, optional: false },
    { name: 'since', type: 'integer', keyed: false, optional: false },
  ]);
  expect(state?.tables.map(({ name, total }) => `${name} ${total}`)).toEqual([
    '_orm_done 2',
    '_orm_migrations 2',
    'customers 1',
    'order_lines 2',
    'orders 1',
    'products 2',
  ]);
});
