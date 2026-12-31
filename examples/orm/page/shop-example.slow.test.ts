/**
 * The shop as a page's example (shop-example.ts): its program builds as a page builds it, among the files the example
 * gives, and its `main`, started as a page starts it on the library's host for a page, migrates the database in memory
 * and sells once, the playground part publishing what it holds. Its history is a run most of
 * whose lines are the library's: every place a step stands on is one the page's line is dragged to.
 *
 * Slow: the library is a hundred modules to build, and the session reads the record of every statement of them.
 */

import { exampleBuild } from 'ista-playground/web/page-program';
import { bundleImport } from 'ista-playground/web/runner-host';
import { expect, it } from 'vitest';
import { placeNear } from '../../../playground/frame/timeline/columns.ts';
import { timelineOf } from '../../../playground/frame/timeline/timeline-model.ts';
import { ownStarts } from '../../../src/playground/build/own-starts.ts';
import { linesOf } from '../../../src/playground/history/lines.ts';
import type { View } from '../../../src/playground/page/view.ts';
import type { Place } from '../../../src/playground/protocol/page-commands.ts';
import { ranOf } from '../../../src/playground/protocol/ran-by.ts';
import { pairedRunner } from '../../../src/playground/runner/paired-runner.test-kit.ts';
import { sessionTest } from '../../../src/playground/session/session.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import type { DatabaseState } from '../library/host/playground/shown.ts';
import { hosts } from './hosts.ts';
import { shop } from './shop-example.ts';

/** More steps than any context of the shop has lines of the shop's own. */
const presses = 60;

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

  // Its places: each the person's own line or a wait, a library's lines only where asked for.
  const heldPlaces = async (libraries: boolean) => {
    const { stretches } = await done({ kind: 'places', after: -1, libraries });
    return new Map(stretches.map((stretch) => [stretch.moment, stretch]));
  };
  const own = await heldPlaces(false);
  const read = async (stream: string, step: number) =>
    (await done({ kind: 'steps', stream, from: step, to: step })).steps;
  const inside = (places: readonly Place[]) =>
    Promise.all(
      places.map(async ({ moment, step }) => {
        const { stream = '' } = viewed.moments[moment] ?? {};
        const [line] = step === undefined ? [] : linesOf(await read(stream, step));
        return line?.site.whose === 'library';
      }),
    );
  expect(await inside([...own.values()].flatMap(({ places }) => places))).not.toContain(true);
  const all = await heldPlaces(true);
  expect([...all.values()].flatMap(({ places }) => places).length).toBeGreaterThan(1000);

  // Every place a step stands on is one a slow drag comes to, stepped over and into from the first.
  const { layout } = timelineOf(viewed, own, false);
  const dragged = new Set(
    Array.from({ length: Math.ceil(layout.width) }, (_, left) => {
      const { moment, step } = placeNear(layout, left)?.place ?? {};
      return `${moment}:${step}`;
    }),
  );
  /** The places `way` stands on, one after another in `stream`, from its first. */
  const stepped = async (stream: string, way: 'over' | 'into'): Promise<readonly Place[]> => {
    const places: Place[] = [];
    while (places.length < presses) {
      const from = places.at(-1);
      // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
      const { place, short } = await done({
        kind: 'stepTo',
        way,
        of: ranOf(stream),
        libraries: false,
        ...(from === undefined ? {} : { from }),
      });
      if (place === undefined || short !== undefined) {
        break;
      }
      places.push(place);
    }
    return places;
  };
  const began = viewed.moments.filter(({ what }) => what.kind === 'began');
  const come = await Promise.all(
    began.flatMap(({ stream }) => [stepped(stream, 'over'), stepped(stream, 'into')]),
  );
  expect(come.flat().length).toBeGreaterThan(20);
  const isMet = ({ moment, step }: Place) => dragged.has(`${moment}:${step}`);
  expect(come.flat().filter((place) => !isMet(place))).toEqual([]);
});
