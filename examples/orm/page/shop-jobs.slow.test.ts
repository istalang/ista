/**
 * The shop's delegated work, as a page tells it (docs/arch/playground.md, Who ran it): `main` runs
 * to the line it awaits its context at and stands there to the answer, and every job the context
 * delegates, the library's connections and transactions under `purchase.ista`'s own lines, is a
 * stream of its own, none of it `main`'s. How the page draws them, a lane under the context's row,
 * is its timeline's to test (playground/frame/timeline/model/live-line.test.ts).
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
  // The frame says the line its words begin on, the first call the statement wrote, which the
  // statement's own step says beside the line it began on.
  const stood = inBlock?.kind === 'statement' ? inBlock.site : undefined;
  expect(stood?.words).toBeDefined();
  expect(stack[0]).toMatchObject({
    site: { module: purchase, line: stood?.words?.from.line, words: stood?.words },
  });
  expect(isOfLibrary(stack.at(-1)?.function ?? '')).toBe(true);
  const functions = stack.map((frame) => frame.function);
  expect(functions.filter((name) => serving.test(name) || name === '/pkg/main.main')).toEqual([]);
  const ofMain = await session.done({ kind: 'steps', stream: main, from: 0, to: 99_999 });
  const ofPurchase = ofMain.steps.filter(
    (step) => step.kind === 'statement' && step.site?.module === purchase,
  );
  expect(ofMain.steps.length).toBeGreaterThan(0);
  expect(ofPurchase).toEqual([]);

  // Every job ran in stretches of its own stream, as many of them at least as there are jobs.
  const ofJobs = stretchesOf(moments).filter(({ stream }) => isJob(stream));
  expect(ofJobs.length).toBeGreaterThanOrEqual(jobs.size);

  // What a job asked says its context.
  const askers = [...calls.values()].flatMap(({ by }) => ('standIn' in by ? [] : [trackOf(by)]));
  expect(askers.filter((by) => contextOf(by) === 'purchase').length).toBeGreaterThan(0);
});
