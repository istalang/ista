/**
 * A runner in a thread of its own (thread-runner.ts): what only a thread gives a session. Each
 * runner loads the host modules anew, so a clean start is a clean stand-in, and killing it stops a
 * program that never returns to its loop, which is reported busy first. The session is the
 * sources', its runner the build's: they share the protocol alone.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { built } from '../../../test/built-modules.test-kit.ts';
import { sessionTest } from '../session/session.test-kit.ts';
import { buildOf, fixtureBuild, program } from '../testing/fixture.test-kit.ts';

// The thread's entry imports the toolchain as Node loads it, so the build's, never the sources',
// whose `.ista` texts only vitest reads.
const { threadRunner } = await built<typeof import('./thread-runner.ts')>(
  'playground/runner/thread-runner.js',
);

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

/** The watching of a real session: real timers and the machine's time. */
const watching = {
  every: (milliseconds: number, tick: () => void) => {
    const timer = setInterval(tick, milliseconds);
    return () => clearInterval(timer);
  },
  realNow: () => Date.now(),
};

describe('a runner in a thread', () => {
  it("loads the host modules anew at each clean start, so a stand-in's state starts clean", async () => {
    const { startMain, ended, until } = testing(fixtureBuild(), { runners: threadRunner });
    await startMain();
    const first = await ended();
    expect(first.contexts.get('main')?.result).toBe('2');
    expect(first.standIns.get('mail')?.state).toMatchObject({ sent: [{}, {}] });
    await startMain();
    const second = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== first.run?.run,
    );
    // The same mail as the first run's, counted from none.
    expect(second.contexts.get('main')?.result).toBe('2');
    expect(second.standIns.get('mail')?.state).toMatchObject({ sent: [{}, {}] });
  });

  it('is reported busy in an endless loop, killed by a stop, and starts again clean', async () => {
    const looping = program(
      'live async fn main() -> Int:',
      '  let rounds = 0',
      '  while true:',
      '    rounds += 1',
      '  rounds',
      'live async fn other() -> Int: 7',
    );
    const { startMain, done, ended, until } = testing(buildOf(looping), {
      runners: threadRunner,
      ...watching,
    });
    const before = Date.now();
    await startMain();
    const busy = await until('the runner to be busy', ({ run }) => run?.busySince !== undefined);
    expect(busy.run?.life).toBe('live');
    expect(busy.run?.busySince).toBeGreaterThanOrEqual(before);
    await done({ kind: 'stop' });
    const stopped = await ended();
    expect(stopped.run).toMatchObject({ end: { how: 'stopped' } });
    expect(stopped.run?.busySince).toBeUndefined();
    await done({ kind: 'start', function: '/pkg/main.other()', arguments: '[]' });
    const again = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== stopped.run?.run,
    );
    expect(again.run?.end).toEqual({ how: 'finished' });
    expect([...again.contexts.values()].map(({ result }) => result)).toEqual(['7']);
  });
});
