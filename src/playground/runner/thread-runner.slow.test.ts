/**
 * A runner in a thread of its own (thread-runner.ts): what only a thread gives a session. Each
 * runner loads the host modules anew, so a clean start is a clean stand-in, and killing it stops a
 * program that never returns to its loop, which is reported busy first; and its stand-ins keep
 * their files in a folder that goes with it. The session is the
 * sources', its runner the build's: they share the protocol alone.
 */

import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { built } from '../../../test/built-modules.test-kit.ts';
import { ownCodeShown } from '../protocol/seen/paths-shown.ts';
import { int } from '../session/record/statement-record.test-kit.ts';
import { realTime } from '../session/runner-link.ts';
import { sessionTest } from '../session/session.test-kit.ts';
import { fixtureBuild, writtenHost } from '../testing/fixture.test-kit.ts';
import { buildOf, program } from '../testing/program-build.test-kit.ts';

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

describe('a runner in a thread', () => {
  it("loads the host modules anew at each clean start, so a stand-in's state starts clean", async () => {
    const { startMain, ended, until } = testing(fixtureBuild(), { runners: threadRunner });
    await startMain();
    const first = await ended();
    expect(first.starts.get('main')?.returned).toEqual(int(2));
    expect(first.standIns.get('mail')?.state).toMatchObject({ sent: [{}, {}] });
    await startMain();
    const second = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== first.run?.run,
    );
    // The same mail as the first run's, counted from none.
    expect(second.starts.get('main')?.returned).toEqual(int(2));
    expect(second.standIns.get('mail')?.state).toMatchObject({ sent: [{}, {}] });
  });

  it('gives each stand-in a folder of its own inside the one it was given, empty at each clean start and removed with the runner', async () => {
    const scratches = mkdtempSync(join(tmpdir(), 'ista-runners-'));
    // It publishes the folder it was given with what it found there, and leaves a file in it.
    const keeping = (id: string) =>
      writtenHost(
        `/pkg/host/${id}.ts`,
        [
          "import { readdirSync, writeFileSync } from 'node:fs';",
          "import { join } from 'node:path';",
          'export default {};',
          'export const playground = {',
          `  id: '${id}',`,
          '  connect: (base) => {',
          '    const folder = base.scratch();',
          '    const found = readdirSync(folder);',
          "    writeFileSync(join(folder, 'kept'), '');",
          '    base.publish({ folder, found });',
          '  },',
          '};',
        ].join('\n'),
      );
    const { startMain, ended, until } = testing(
      buildOf(program('live async fn main() -> Int: 1'), [keeping('kept'), keeping('other')]),
      { runners: () => threadRunner(scratches) },
    );
    const stateOf = ({ standIns }: Awaited<ReturnType<typeof ended>>, id = 'kept') =>
      standIns.get(id)?.state as { readonly folder: string; readonly found: string[] };
    await startMain();
    const first = await ended();
    expect(stateOf(first).found).toEqual([]);
    // Its own folder, in its runner's, in the one given.
    expect(dirname(dirname(stateOf(first).folder))).toBe(scratches);
    expect(readdirSync(stateOf(first).folder)).toEqual(['kept']);
    // Another stand-in's is another folder of the same runner's: neither finds the other's file.
    expect(stateOf(first, 'other').found).toEqual([]);
    expect(dirname(stateOf(first, 'other').folder)).toBe(dirname(stateOf(first).folder));
    expect(stateOf(first, 'other').folder).not.toBe(stateOf(first).folder);
    await startMain();
    const second = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== first.run?.run,
    );
    // Another runner's folder, which holds nothing of the first's; the first went with its runner.
    expect(stateOf(second).found).toEqual([]);
    expect(stateOf(second).folder).not.toBe(stateOf(first).folder);
    await vi.waitFor(() => expect(existsSync(stateOf(first).folder)).toBe(false));
    tested?.close();
    await vi.waitFor(() => expect(readdirSync(scratches)).toEqual([]));
    rmSync(scratches, { recursive: true });
  });

  it('is a failed run when a host module ends its thread, and starts again clean', async () => {
    const leaving = writtenHost(
      '/pkg/host/leaving.ts',
      "export default { '/pkg/main.leave()': () => process.exit(3) };",
    );
    const left = program(
      'extern fn leave() -> Int',
      'live async fn main() -> Int: leave()',
      'live async fn other() -> Int: 7',
    );
    const { startMain, done, ended, until } = testing(buildOf(left, [leaving]), {
      runners: threadRunner,
    });
    await startMain();
    const failed = await ended();
    expect(failed.run?.end).toMatchObject({
      how: 'failed',
      message: expect.stringContaining('exit code 3'),
    });
    await done({ kind: 'start', function: '/pkg/main.other()', arguments: '[]' });
    const again = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== failed.run?.run,
    );
    expect(again.run?.end).toEqual({ how: 'finished' });
  });

  const looping = program(
    'live async fn main() -> Int:',
    '  let rounds = 0',
    '  while true:',
    '    rounds += 1',
    '  rounds',
    'live async fn other() -> Int: 7',
  );

  it('is reported busy in an endless loop, killed by a stop, and starts again clean', async () => {
    const { startMain, done, ended, until } = testing(buildOf(looping), {
      runners: threadRunner,
      ...realTime,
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
    expect([...again.starts.values()].map(({ returned }) => returned)).toEqual([int(7)]);
  });

  // The loop tells its record as fast as it spins and never hears its session: what it posts is
  // bounded in rate whatever it tells (told-record.ts), or a stop would queue behind the flood.
  it("tells an endless loop's record a few times a second, read past the stop as it last stood", async () => {
    const { startMain, done, ended, until, view } = testing(buildOf(looping), {
      runners: threadRunner,
      ...realTime,
    });
    const stream = 'start:main';
    const spans = new Set<number>();
    const counting = view.subscribe(() => {
      spans.add(view.get().records.get(stream)?.last ?? -1);
    });
    await startMain();
    const began = Date.now();
    await until('the runner to be busy', ({ run }) => run?.busySince !== undefined);
    const tellings = (Date.now() - began) / 250;
    counting();
    expect(spans.size).toBeGreaterThan(2);
    // One telling each quarter of a second, and the first two at once.
    expect(spans.size).toBeLessThanOrEqual(Math.ceil(tellings) + 3);
    await done({ kind: 'stop' });
    const stopped = await ended();
    const record = stopped.records.get(stream);
    expect(record?.authorsFrom).toBeGreaterThan(0);
    const { stack } = await done({
      kind: 'variables',
      paths: ownCodeShown,
      stream,
      at: record?.last ?? -1,
    });
    // Written by steps the ring dropped long before: the loop's own count, far past the ring.
    const rounds = stack[0]?.variables.find(({ name }) => name === 'rounds')?.value;
    const counted = Number(
      rounds !== null && typeof rounds === 'object' && 'text' in rounds && rounds.text,
    );
    expect(counted).toBeGreaterThan(100_000);
  });
});
