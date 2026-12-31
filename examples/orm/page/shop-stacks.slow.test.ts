/**
 * The call stack at every step of the shop's record (src/playground/record/stream-steps.ts): a
 * run most of whose steps are the library's, thousands under one line of the shop's, and at each
 * of them the stack reaches down to the shop's own code that led there, or in a job's stream to
 * the block it was delegated.
 *
 * Read from what the runner tells, into streams as a session keeps them: a session answers one
 * stack a command, each with the whole stream's outline read for it, and the shop has tens of
 * thousands of steps.
 *
 * Slow: the library is a hundred modules to build.
 */

import { isOfLibrary } from '@istalang/ista/playground';
import { exampleBuild } from 'ista-playground/web/page-program';
import { exampleStarted } from 'ista-playground/web/testing/example-started.test-kit';
import { expect, it } from 'vitest';
import { streamOf } from '../../../src/playground/protocol/ran-by.ts';
import type { RunnerHandle } from '../../../src/playground/protocol/runner/runner-channel.ts';
import type { Told } from '../../../src/playground/protocol/runner/runner-told.ts';
import { StreamSteps } from '../../../src/playground/record/stream-steps.ts';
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
  if (build.kind !== 'built') {
    throw new Error('The shop did not build.');
  }
  const { functions } = build.record.sources;
  const isLibrary = (called: number) => isOfLibrary(functions[called]?.name ?? '');
  const streams = new Map<string, StreamSteps>();
  const kept = (told: Told) => {
    if (told.kind !== 'recorded' && told.kind !== 'recordStands') {
      return;
    }
    const name = streamOf(told.of);
    const stream = streams.get(name) ?? new StreamSteps({ authors: size, others: size }, isLibrary);
    streams.set(name, stream);
    if (told.kind === 'recordStands') {
      stream.stands(told.state);
    } else {
      for (const event of told.events) {
        stream.heard(event);
      }
    }
  };
  const { ended } = await exampleStarted(build, hosts, {
    over: (runner) => overheard(runner, kept),
    patience: longTestTimeout,
  });
  expect((await ended()).starts.get('main')).toMatchObject({ state: 'returned' });
  const outermost = [...streams].map(([name, stream]) => ({
    name,
    frames: stream.read(0, stream.span.last).map(({ step }) => stream.stackAt(step)?.at(-1)),
  }));
  expect(outermost.find(({ name }) => name === 'start:main')?.frames.length).toBeGreaterThan(1000);
  // No step stands on a library's frame alone. A job's stream apart: its stack ends at the block
  // it was delegated, a library's here, with the shop's own line under it (shop-jobs.slow.test.ts).
  const alone = outermost
    .filter(({ name }) => !name.startsWith('job:'))
    .flatMap(({ frames }) =>
      frames.filter((frame) => frame === undefined || isLibrary(frame.function)),
    );
  expect(alone).toEqual([]);
  // What was started is one call, under every step of its stream.
  const roots = outermost
    .filter(({ name }) => name.startsWith('start:'))
    .map(({ frames }) => new Set(frames.map((frame) => frame?.frame)).size);
  expect(new Set(roots)).toEqual(new Set([1]));
});
