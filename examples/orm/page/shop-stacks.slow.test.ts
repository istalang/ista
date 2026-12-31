/**
 * The call stack at every step of the shop's record (src/playground/record/stream-steps.ts): a
 * run most of whose steps are the library's, thousands under one line of the shop's, and at each
 * of them the stack reaches down to the shop's own code that led there.
 *
 * Read from what the runner tells, into streams as a session keeps them: a session answers one
 * stack a command, each with the whole stream's outline read for it, and the shop has tens of
 * thousands of steps.
 *
 * Slow: the library is a hundred modules to build.
 */

import { exampleBuild } from 'ista-playground/web/page-program';
import { bundleImport } from 'ista-playground/web/runner-host';
import { expect, it } from 'vitest';
import { streamOf } from '../../../src/playground/protocol/ran-by.ts';
import type { RunnerHandle } from '../../../src/playground/protocol/runner/runner-channel.ts';
import type { Told } from '../../../src/playground/protocol/runner/runner-told.ts';
import { StreamSteps } from '../../../src/playground/record/stream-steps.ts';
import { pairedRunner } from '../../../src/playground/runner/paired-runner.test-kit.ts';
import { sessionTest } from '../../../src/playground/session/session.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { hosts } from './hosts.ts';
import { shop } from './shop-example.ts';

/** `runner`, what it tells also given to `heard`, before its session hears it. */
const overheard = (runner: RunnerHandle, heard: (told: Told) => void): RunnerHandle => ({
  ...runner,
  receive: (session) =>
    runner.receive((told) => {
      heard(told);
      session(told);
    }),
});

/** More than the shop tells: every step of it is held. */
const size = 200_000;

it("has a stack down to the shop's own code at every step of its record", {
  timeout: longTestTimeout,
}, async () => {
  const build = exampleBuild(shop);
  const streams = new Map<string, StreamSteps>();
  const kept = (told: Told) => {
    if (told.kind !== 'recorded' && told.kind !== 'recordStands') {
      return;
    }
    const name = streamOf(told.of);
    const stream = streams.get(name) ?? new StreamSteps({ authors: size, others: size });
    streams.set(name, stream);
    if (told.kind === 'recordStands') {
      stream.stands(told.state);
    } else {
      for (const event of told.events) {
        stream.heard(event);
      }
    }
  };
  const { startMain, until, close, view } = sessionTest(build, {
    runners: () => overheard(pairedRunner(bundleImport(hosts)), kept),
  });
  whenTestDone(close);
  await until('the build to be taken', ({ build: { taken } = {} }) => taken !== undefined);
  await startMain();
  await new Promise<void>((resolve) => {
    whenTestDone(
      view.subscribe(() => {
        if (view.get().run?.life === 'ended') {
          resolve();
        }
      }),
    );
  });
  expect(view.get().starts.get('main')).toMatchObject({ state: 'returned' });
  const outermost = [...streams].map(([name, stream]) => ({
    name,
    frames: stream.read(0, stream.span.last).map(({ step }) => stream.stackAt(step)?.at(-1)),
  }));
  expect(outermost.find(({ name }) => name === 'start:main')?.frames.length).toBeGreaterThan(1000);
  // No step stands on a library's frame alone.
  const alone = outermost.flatMap(({ frames }) =>
    frames.filter((frame) => frame?.whose !== 'author'),
  );
  expect(alone).toEqual([]);
  // What was started is one call, under every step of its stream.
  const roots = outermost
    .filter(({ name }) => name.startsWith('start:'))
    .map(({ frames }) => new Set(frames.map((frame) => frame?.frame)).size);
  expect(new Set(roots)).toEqual(new Set([1]));
});
