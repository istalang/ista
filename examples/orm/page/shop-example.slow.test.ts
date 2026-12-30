/**
 * The shop as a page's example (shop-example.ts): its program builds as a page builds it, among the files the example
 * gives, and its `main`, started as a page starts it on the library's host for a page, migrates the database in memory
 * and sells once, the playground part publishing what it holds. Its history is walked as the page's line is moved:
 * a run most of whose lines are the library's, which every place passes over.
 *
 * Slow: the library is a hundred modules to build, and the session reads the record of every statement of them.
 */

import { exampleBuild } from 'ista-playground/web/page-program';
import { bundleImport } from 'ista-playground/web/runner-host';
import { expect, it } from 'vitest';
import { placeAfter, placeBefore } from '../../../playground/frame/timeline/position-walk.ts';
import type { StepsRead } from '../../../playground/view/history/steps-read.ts';
import { ownStarts } from '../../../src/playground/build/own-starts.ts';
import { linesOf } from '../../../src/playground/history/lines.ts';
import type { Position } from '../../../src/playground/history/looking.ts';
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
  const { startMain, until, close, view, done } = sessionTest(build, {
    runners: () => pairedRunner(bundleImport(hosts)),
  });
  whenTestDone(close);
  await until('the build to be taken', ({ build: { taken } = {} }) => taken !== undefined);
  expect(view.get().run?.refused).toBeUndefined();
  await startMain();
  const viewed = await ended(view);
  const { starts, standIns } = viewed;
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

  // Every move of the line back shows another line or another moment, none of them in the library.
  const read: StepsRead = async (stream, from, to) =>
    (await done({ kind: 'steps', stream, from, to })).steps;
  const places: Position[] = [];
  const shown: { readonly module: string | undefined; readonly at: string }[] = [];
  let place = await placeBefore(viewed, undefined, read);
  while (place !== undefined) {
    // biome-ignore-start lint/performance/noAwaitInLoops: each place is found from the one after it.
    const { moment, step } = place;
    const { stream = '', site } = viewed.moments[moment] ?? {};
    const stood = step === undefined ? site : linesOf(await read(stream, step, step))[0]?.site;
    shown.push({ module: stood?.module, at: `${moment} ${stood?.module}:${stood?.line}` });
    places.push(place);
    place = await placeBefore(viewed, place, read);
    // biome-ignore-end lint/performance/noAwaitInLoops: each place is found from the one after it.
  }
  expect(new Set(shown.map(({ module }) => module))).toEqual(
    new Set(['/pkg/main', '/pkg/purchase', undefined]),
  );
  expect(shown.filter(({ at }, before) => at === shown[before + 1]?.at)).toEqual([]);
  // The way on goes over the same places, to the last moment, the present.
  const on: Position[] = [];
  place = places.at(-1);
  while (place !== undefined) {
    on.push(place);
    // biome-ignore lint/performance/noAwaitInLoops: each place is found from the one before it.
    place = await placeAfter(viewed, place, read);
  }
  expect(on.at(-1)).toMatchObject({ moment: viewed.moments.length - 1 });
  expect(on.slice(0, places.length)).toEqual(places.toReversed());
});
