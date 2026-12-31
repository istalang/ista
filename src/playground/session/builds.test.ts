/**
 * The builds of a session (builds.ts): one in use, taken as it is made while no run lives, a
 * failed one leaving it in use, and one under way said until its making ends.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { buildOf, program } from '../testing/program-build.test-kit.ts';
import { int } from './record/statement-record.test-kit.ts';
import { sessionTest } from './session.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const counting = (gives: number) =>
  program(`live async fn main() -> Int: ${gives}`, 'live async fn other() -> Int: 7');

describe('the builds', () => {
  it('say one is under way while a shell makes it, until the making ends, however it ends', async () => {
    const { session, view } = testing();
    const first = Promise.withResolvers<ReturnType<typeof buildOf>>();
    const making = session.building(() => first.promise);
    expect(view.get().build).toMatchObject({ making: true, taken: undefined });
    first.resolve(buildOf(counting(1)));
    await making;
    expect(view.get().build).toMatchObject({ making: false, taken: { number: 1 }, latest: 1 });
    const second = Promise.withResolvers<ReturnType<typeof buildOf>>();
    const failing = session.building(() => second.promise);
    expect(view.get().build).toMatchObject({ making: true, taken: { number: 1 } });
    second.reject(new Error('The disk is gone.'));
    await expect(failing).rejects.toThrow('The disk is gone.');
    expect(view.get().build).toMatchObject({ making: false, taken: { number: 1 }, latest: 1 });
  });

  it('take no build of the texts and host modules of the one in use, whose run is kept', async () => {
    const { session, startMain, ended, view } = testing();
    // A build as a shell's maker gives one, with what it tells builds apart by.
    const ofText = (count: number, told: string) => ({ ...buildOf(counting(count)), told });
    session.made(ofText(1, 'one'));
    await startMain();
    await ended();
    session.made(ofText(1, 'one'));
    expect(view.get()).toMatchObject({ build: { taken: { number: 1 } }, run: { life: 'ended' } });
    session.made(ofText(2, 'two'));
    expect(view.get()).toMatchObject({ build: { taken: { number: 3 } }, run: { life: 'none' } });
  });

  it('take each good one as it is made, a clean state on it', async () => {
    const { session, startMain, ended, send, view } = testing();
    expect(view.get().build).toBeUndefined();
    expect(
      await send({ kind: 'start', function: '/pkg/main.main()', arguments: '[]' }),
    ).toMatchObject({
      kind: 'refused',
    });
    session.made(buildOf(counting(1)));
    expect(view.get().build).toMatchObject({ taken: { number: 1 }, texts: 'built', changed: [] });
    session.made(buildOf(counting(2)));
    expect(view.get().build).toMatchObject({ taken: { number: 2 }, latest: 2 });
    await startMain();
    const first = await ended();
    expect(first.starts.get('main')?.returned).toEqual(int(2));
    // What the ended run told is of the build it ran in, and goes with it.
    session.made(buildOf(counting(3)));
    const taken = view.get();
    expect(taken.build).toMatchObject({ taken: { number: 3 }, texts: 'built' });
    expect(taken.run).toMatchObject({ life: 'none', build: 3 });
    expect(taken.run?.run).not.toBe(first.run?.run);
    expect(taken.starts.size + taken.contexts.size).toBe(0);
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(3));
  });

  it('refuse a start while one is being made: what would start is about to be another', async () => {
    const { session, send, startMain, ended } = testing(buildOf(counting(1)));
    const next = Promise.withResolvers<ReturnType<typeof buildOf>>();
    const making = session.building(() => next.promise);
    expect(await send({ kind: 'start', function: '/pkg/main.main()', arguments: '[]' })).toEqual({
      kind: 'refused',
      why: 'A build is being made: start once it is.',
    });
    next.resolve(buildOf(counting(2)));
    await making;
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(2));
  });

  it('refuse a build beside a run that lives, whatever shell would make it', async () => {
    let asked = 0;
    const waiting = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int: await ask("main")',
    );
    const { startMain, until, send, done } = testing(buildOf(waiting), {
      shell: {
        build: () => {
          asked += 1;
        },
      },
    });
    await done({ kind: 'build' });
    await startMain();
    await until('the run to live', ({ run }) => run?.life === 'live');
    expect(await send({ kind: 'build' })).toEqual({
      kind: 'refused',
      why: 'A run lives: stop it before building.',
    });
    await done({ kind: 'stop' });
    await done({ kind: 'build' });
    expect(asked).toBe(2);
  });

  it('leave a run that began while a shell waited for the texts to build living', async () => {
    const waiting = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int: await ask("main")',
    );
    // As a page's worker does: the edits come on another channel, and the build waits for them.
    const edits = Promise.withResolvers<void>();
    const { session, startMain, send, view, leftToPerson } = testing(buildOf(waiting), {
      shell: {
        build: async () => {
          await edits.promise;
          await session.building(() => buildOf(counting(2)));
        },
      },
    });
    const building = send({ kind: 'build' });
    const begun = await startMain().then(
      () => true,
      () => false,
    );
    if (begun) {
      await leftToPerson(1);
    }
    edits.resolve();
    const { kind } = await building;
    // Either the start is refused and the build made, or the run lives on and no build is.
    expect({ begun, life: view.get().run?.life, build: kind }).toEqual(
      begun ? { begun, life: 'live', build: 'refused' } : { begun, life: 'none', build: 'done' },
    );
  });

  it('begin no run while one is being made, of a start whose runner was still loading', async () => {
    const { session, startMain, view, until } = testing(buildOf(counting(1)));
    const next = Promise.withResolvers<ReturnType<typeof buildOf>>();
    const lives: (string | undefined)[] = [];
    const stop = view.subscribe(() => {
      const { build, run } = view.get();
      if (build?.making === true) {
        lives.push(run?.life);
      }
    });
    const started = startMain().catch(() => undefined);
    const making = session.building(() => next.promise);
    await until('the runner to load', ({ run }) => run?.leftToPerson !== undefined);
    await started;
    next.resolve(buildOf(counting(2)));
    await making;
    stop();
    expect(new Set(lives)).toEqual(new Set(['none']));
  });

  it('keep the last good one when a build fails, the texts said failed, with the diagnostics', async () => {
    const { session, startMain, ended, view } = testing(buildOf(counting(1)));
    session.made(buildOf(program('live async fn main() -> Int: "one"')));
    const { build } = view.get();
    expect(build).toMatchObject({
      taken: { number: 1 },
      latest: 2,
      texts: 'failed',
      changed: ['main.ista'],
    });
    expect(build?.diagnostics).toMatchObject([
      { severity: 'error', at: { module: '/pkg/main', line: 1 } },
    ]);
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(1));
  });
});
