/**
 * The shop's delegated work, as a page tells it (docs/arch/playground.md, Who ran it): `main` runs
 * to the line it awaits its context at and stands there to the answer, and every job the context
 * delegates, the library's connections and transactions under `purchase.ista`'s own lines, is a
 * stream of its own in a lane under the context's row, none of it `main`'s.
 *
 * Here and not beside the timeline's model: only the shop has a library delegating under an
 * author's line, and a `main` whose awaits before its context take no time of the clock.
 *
 * Slow: the library is a hundred modules to build.
 */

import {
  contextOf,
  isOfLibrary,
  ownCodeShown,
  ranOf,
  stretchesOf,
  trackOf,
} from '@istalang/ista/playground';
import { exampleBuild } from 'ista-playground/web/page-program';
import { exampleStarted } from 'ista-playground/web/testing/example-started.test-kit';
import { expect, it } from 'vitest';
import { allShown } from '../../../playground/frame/timeline/model/rows-shown.ts';
import { timelineOf } from '../../../playground/frame/timeline/model/timeline-model.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { hosts } from './hosts.ts';
import { shop } from './shop-example.ts';

const main = 'start:main';
/**
 * Where `main` awaits its context (shop/playground.ista), where `buy` opens its transaction and a
 * line of that transaction's block (shop/purchase.ista).
 */
const lines = { awaited: 20, transaction: 27, inBlock: 29 };
const purchase = '/pkg/purchase';
const serving = /\._(?:serve|serveInstance|runJob)\b/u;

it("tells the shop's jobs on their context's track, `main` awaiting from its line to the answer", {
  timeout: longTestTimeout,
}, async () => {
  const session = await exampleStarted(exampleBuild(shop), hosts, { patience: longTestTimeout });
  const viewed = await session.ended();
  const { moments, jobs, calls } = viewed;
  const isJob = (stream: string) => 'job' in ranOf(stream);

  // `main` runs to its await of the context and stands there: its next moment is the answer, at
  // the same step, so no step of a job is its own.
  const own = moments.filter(({ stream }) => stream === main);
  const awaited = own.findLast(({ what }) => what.kind === 'awaited');
  expect(awaited).toMatchObject({ site: { module: '/pkg/main', line: lines.awaited } });
  expect(awaited?.stood.waits).toMatchObject([{ kind: 'instance', instance: 'purchase' }]);
  const after = awaited === undefined ? [] : own.slice(own.indexOf(awaited) + 1);
  expect(after.map(({ what }) => what.kind)).toEqual(['answered', 'returned']);
  expect(after[0]?.step).toBe(awaited?.step);
  // Nor a line of the purchase: what it stood on is its own code and the migrations it applied.
  expect(own.filter(({ site }) => site?.module === purchase)).toEqual([]);

  // Every job is the context's, served by `main`, and ended answered.
  expect(jobs.size).toBeGreaterThan(1);
  for (const job of jobs.values()) {
    expect(job).toMatchObject({ context: 'purchase', by: 'main', state: 'returned' });
  }
  // The transaction's: at a line of its block, the stack ends at the library's block that the
  // job is, the serving loop and `main` no part of it, and under it is the shop's own line that
  // led to the `delegate`.
  const [ofJob = '', transaction] =
    [...jobs].find(([, { delegatedAt }]) => delegatedAt?.line === lines.transaction) ?? [];
  expect(transaction?.delegatedAt).toMatchObject({ module: purchase });
  const { steps } = await session.done({ kind: 'steps', stream: ofJob, from: 0, to: 9999 });
  const inBlock = steps.find(
    (step) =>
      step.kind === 'statement' &&
      step.site?.module === purchase &&
      step.site.line === lines.inBlock,
  );
  const { stack } = await session.done({
    kind: 'variables',
    paths: ownCodeShown,
    stream: ofJob,
    at: inBlock?.step ?? -1,
  });
  expect(stack[0]).toMatchObject({ site: { module: purchase, line: lines.inBlock } });
  expect(isOfLibrary(stack.at(-1)?.function ?? '')).toBe(true);
  const functions = stack.map((frame) => frame.function);
  expect(functions.filter((name) => serving.test(name) || name === '/pkg/main.main')).toEqual([]);
  const ofMain = await session.done({ kind: 'steps', stream: main, from: 0, to: 99_999 });
  const ofPurchase = ofMain.steps.filter(
    (step) => step.kind === 'statement' && step.site?.module === purchase,
  );
  expect(ofMain.steps.length).toBeGreaterThan(0);
  expect(ofPurchase).toEqual([]);

  // On the timeline every stretch of a job is in a lane under the context's row, none of that
  // row's nor of `main`'s, whose line goes on over its awaits of the database, which took no
  // time, and breaks at the context. The jobs follow each other: they share lanes.
  const { tracks } = timelineOf(viewed, new Map(), allShown);
  const lanes = tracks.filter(({ node }) => node.key.startsWith('lane:purchase:'));
  const itsRow = tracks.find(({ node }) => node.key === 'context:purchase');
  const started = tracks.find(({ node }) => node.isStart);
  const covers = (track: typeof started, column: number) =>
    track?.ran.some(({ from, to }) => column >= from && column <= to) === true;
  const stretches = stretchesOf(moments);
  const columns = stretches.flatMap((stretch, column) => (isJob(stretch.stream) ? [column] : []));
  expect(columns.length).toBeGreaterThanOrEqual(jobs.size);
  expect(lanes.length).toBeGreaterThan(0);
  expect(lanes.length).toBeLessThan(jobs.size);
  expect(columns.filter((column) => !lanes.some((lane) => covers(lane, column)))).toEqual([]);
  expect(columns.filter((column) => covers(itsRow, column) || covers(started, column))).toEqual([]);
  expect(started?.ran).toHaveLength(2);

  // What a job asked says its context.
  const askers = [...calls.values()].flatMap(({ by }) => ('standIn' in by ? [] : [trackOf(by)]));
  expect(askers.filter((by) => contextOf(by) === 'purchase').length).toBeGreaterThan(0);
});
