/**
 * The run of a session (docs/arch/playground.md, Builds, The run): how it ends, what a start
 * does after it, contexts served once `main` returned, a `connect` that threw, the builds taken
 * and offered, and a stand-in's state and commands.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import {
  fixtureBuild,
  fixtureProgram,
  mailHost,
  writtenHost,
} from '../testing/fixture.test-kit.ts';
import { buildOf, program } from '../testing/program-build.test-kit.ts';
import { int } from './record/statement-record.test-kit.ts';
import { nameOf, savedBy, sessionTest, startedAt } from './session.test-kit.ts';

const outboxPage = /\/fixture\/host\/outbox-panel\.ts$/u;

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const counting = (gives: number) =>
  program(`live async fn main() -> Int: ${gives}`, 'live async fn other() -> Int: 7');

describe('a run', () => {
  it('serves its contexts after main returned, and ends by itself once all are over', async () => {
    const { startMain, startIs, ended } = testing(fixtureBuild());
    await startMain();
    const returned = await startIs('main', 'returned');
    // The reminder was spawned by the welcome, and outlives the start that began it.
    expect(returned.contexts.get('welcome/1')).toMatchObject({
      parent: { context: 'welcome' },
      state: 'waiting',
    });
    expect(returned.run?.life).toBe('live');
    const { contexts, run, moments } = await ended();
    expect(run?.end).toEqual({ how: 'finished' });
    expect(contexts.get('welcome/1')).toMatchObject({
      state: 'returned',
      returned: 'reminded as 2',
    });
    expect(contexts.get('welcome')).toMatchObject({ parent: { start: 'main' } });
    expect(savedBy({ moments })).toContain('context:welcome/1');
  });

  it('begins at the real time of its first start, however long its clean state stood', async () => {
    let real = startedAt;
    const { startMain, ended } = testing(fixtureBuild(), { realNow: () => real });
    real += 27 * 60_000;
    await startMain();
    const { clockStarted, logs, moments } = await ended();
    expect(clockStarted).toBe(real);
    expect(logs[0]?.at).toBe(real);
    expect(moments[0]?.at).toBe(real);
  });

  it('keeps a clock a person set before its first start', async () => {
    const { startMain, done, ended } = testing(fixtureBuild(), { realNow: () => startedAt + 5 });
    // Paused, the clock is where it was moved at once: playing, it goes there as nothing else can happen.
    await done({ kind: 'pause' });
    await done({ kind: 'clock', move: { by: 60_000 } });
    await done({ kind: 'play' });
    await startMain();
    const { logs, clockStarted } = await ended();
    expect(logs[0]?.at).toBe(startedAt + 5 + 60_000);
    expect(clockStarted).toBe(startedAt + 5);
  });

  it('that ended by itself starts clean at the next start, as a new run', async () => {
    const { startMain, ended, until } = testing(buildOf(counting(1)));
    await startMain();
    const first = await ended();
    expect(first.run?.end).toEqual({ how: 'finished' });
    await startMain();
    const second = await until(
      'the next run to end',
      ({ run }) => run?.life === 'ended' && run.run !== first.run?.run,
    );
    expect(second.run?.run).toBe((first.run?.run ?? 0) + 1);
    expect([...second.starts.keys()]).toEqual(['main']);
    expect(second.contexts.size).toBe(0);
  });

  it('is stopped by killing its runner, and starts clean after', async () => {
    const asking = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int: await ask("How many?")',
    );
    const { startMain, leftToPerson, done, send, ended, view } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'stop' });
    const stopped = await ended();
    expect(stopped.run?.end).toEqual({ how: 'stopped' });
    // What was told of it stays, and nothing of it can be answered any more.
    expect(stopped.calls.get(1)?.state).toBe('unanswered');
    const late = await send({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '1' } });
    expect(late).toMatchObject({ kind: 'refused' });
    expect(await send({ kind: 'stop' })).toMatchObject({ kind: 'refused' });
    await startMain();
    const again = await leftToPerson(1);
    expect(again.run).toMatchObject({ life: 'live', run: (stopped.run?.run ?? 0) + 1 });
    expect(view.get().calls.size).toBe(1);
  });

  it('starts clean after a crash', async () => {
    const asking = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int: await ask("How many?")',
    );
    const { startMain, leftToPerson, done, ended } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'Gone.' } });
    expect((await ended()).run?.end).toEqual({ how: 'crashed', call: 1 });
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '3' } });
    const { starts, run } = await ended();
    expect(run?.end).toEqual({ how: 'finished' });
    expect(starts.get('main')?.returned).toEqual(int(3));
  });

  it('ends when main panics, with its message and trace', async () => {
    const { startMain, ended } = testing(buildOf(program('live async fn main(): panic("no")')));
    await startMain();
    const { run } = await ended();
    expect(run?.end).toMatchObject({ how: 'panicked', start: 'main', message: 'no' });
  });

  it('takes a second start beside the first, and begins clean when main is started again', async () => {
    const waiting = program(
      'extern live async fn ask(question: String) -> Int',
      'live async fn main() -> Int: await ask("main")',
      'live async fn other() -> Int: await ask("other")',
    );
    const { startMain, done, leftToPerson, until } = testing(buildOf(waiting));
    await startMain();
    await leftToPerson(1);
    const name = nameOf(
      (await done({ kind: 'start', function: '/pkg/main.other()', arguments: '[]' })).ran,
    );
    const both = await leftToPerson(2);
    expect([...both.starts.values()].map(({ name: each, isMain }) => [each, isMain])).toEqual([
      ['main', true],
      [name, false],
    ]);
    expect(both.calls.get(2)?.by).toEqual({ start: name });
    await startMain();
    const clean = await until(
      'a new run',
      ({ run }) => run?.run === (both.run?.run ?? 0) + 1 && run.life === 'live',
    );
    expect([...clean.starts.keys()]).toEqual(['main']);
  });

  it('refuses a start the program has not', async () => {
    const { send } = testing(buildOf(counting(1)));
    const answer = await send({ kind: 'start', function: '/pkg/main.none()', arguments: '[]' });
    expect(answer).toMatchObject({ kind: 'refused' });
  });
});

describe('a start and a context of one name', () => {
  it('are kept apart: each its own state and result, the context a child of the start', async () => {
    const named = program(
      runtimeImport,
      "from '/std/log' import * as log",
      'ista async fn work() -> Int:',
      '  log.info("working")',
      '  5',
      'live async fn main() -> Int:',
      '  log.info("starting")',
      '  1 + await runtime.once("main") work()',
    );
    const { startMain, ended } = testing(buildOf(named));
    await startMain();
    const { starts, contexts, logs } = await ended();
    expect(starts.get('main')).toMatchObject({ state: 'returned', returned: int(6) });
    expect(contexts.get('main')).toMatchObject({
      parent: { start: 'main' },
      state: 'returned',
      returned: { kind: 'int', text: '5' },
    });
    expect(logs.map(({ text, by }) => [text, by])).toEqual([
      ['starting', { start: 'main' }],
      ['working', { context: 'main' }],
    ]);
  });
});

describe('a connect that threw', () => {
  it('refuses every start with its error, until trying again makes a new runner', async () => {
    // The module is loaded once in this thread, so its second connect is the one that works.
    const unsteady = writtenHost(
      '/pkg/host/unsteady.ts',
      [
        'let connects = 0;',
        'export default {};',
        'export const playground = {',
        "  id: 'unsteady',",
        '  connect: () => {',
        '    connects += 1;',
        "    if (connects === 1) throw new Error('The service is down.');",
        '  },',
        '};',
      ].join('\n'),
    );
    const { send, done, startMain, until, ended } = testing(buildOf(counting(4), [unsteady]));
    const { run } = await until('the refusal', (viewed) => viewed.run?.refused !== undefined);
    expect(run?.refused?.refusals).toEqual([
      '/pkg/host/unsteady.ts: its connect threw: The service is down.',
    ]);
    const main = '/pkg/main.main()';
    const refused = await send({ kind: 'start', function: main, arguments: '[]' });
    expect(refused.kind === 'refused' && refused.why).toContain('The service is down.');
    await done({ kind: 'tryAgain' });
    await until(
      'the refusal to go',
      (viewed) => viewed.run?.refused === undefined && viewed.standIns.has('unsteady'),
    );
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(4));
  });
});

describe('a program whose hosts are wrong', () => {
  it('refuses every start, each problem naming its module: unfit, repeated, a part that is none, an id taken', async () => {
    const part = (id: string) => `export default {};\nexport const playground = { id: '${id}' };`;
    const send = "export default { '/pkg/main.send(String, String)': () => undefined };";
    const hosts = [
      writtenHost('/pkg/host/first.ts', part('same')),
      writtenHost('/pkg/host/second.ts', part('same')),
      writtenHost('/pkg/host/none.ts', 'export default {};\nexport const playground = 7;'),
      writtenHost('/pkg/host/unfit.ts', 'export const nothing = 1;'),
      writtenHost('/pkg/host/sender.ts', send),
      writtenHost('/pkg/host/other-sender.ts', send),
    ];
    const { send: sent, until } = testing(buildOf(counting(1), hosts));
    const { run, standIns } = await until(
      'the refusal',
      (viewed) => viewed.run?.refused !== undefined,
    );
    expect(run?.refused?.refusals).toEqual([
      expect.stringContaining('has no default export of extern implementations.'),
      "'/pkg/host/other-sender.ts' implements /pkg/main.send(String, String), which '/pkg/host/sender.ts' does too.",
      "/pkg/host/second.ts: another stand-in is 'same' already.",
      "/pkg/host/none.ts: its playground export isn't an object.",
    ]);
    expect([...standIns.keys()]).toEqual(['same']);
    const refused = await sent({ kind: 'start', function: '/pkg/main.main()', arguments: '[]' });
    expect(refused.kind === 'refused' && refused.why).toContain("another stand-in is 'same'");
  });
});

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

  it('offer no build of the texts and host modules of the one in use', async () => {
    const { session, startMain, ended, view } = testing();
    // A build as a shell's maker gives one, with what it tells builds apart by.
    const ofText = (count: number, told: string) => ({ ...buildOf(counting(count)), told });
    session.made(ofText(1, 'one'));
    await startMain();
    await ended();
    session.made(ofText(1, 'one'));
    expect(view.get().build).toMatchObject({ taken: { number: 1 }, offered: undefined });
    session.made(ofText(2, 'two'));
    expect(view.get().build).toMatchObject({ taken: { number: 1 }, offered: { number: 3 } });
  });

  it('take the first good one, offer the next while a run was begun, and switch clean', async () => {
    const { session, startMain, ended, done, send, until, view } = testing();
    expect(view.get().build).toBeUndefined();
    expect(
      await send({ kind: 'start', function: '/pkg/main.main()', arguments: '[]' }),
    ).toMatchObject({
      kind: 'refused',
    });
    session.made(buildOf(counting(1)));
    expect(view.get().build).toMatchObject({
      taken: { number: 1 },
      offered: undefined,
      stale: false,
    });
    // Nothing has run: the next good one is taken as it comes.
    session.made(buildOf(counting(2)));
    expect(view.get().build).toMatchObject({ taken: { number: 2 }, offered: undefined, latest: 2 });
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(2));
    session.made(buildOf(counting(3)));
    const offered = view.get();
    expect(offered.build).toMatchObject({ taken: { number: 2 }, offered: { number: 3 } });
    expect(offered.run).toMatchObject({ life: 'ended', build: 2 });
    await done({ kind: 'takeBuild' });
    const taken = await until('the build to be taken', ({ build }) => build?.taken?.number === 3);
    expect(taken.build?.offered).toBeUndefined();
    expect(taken.run).toMatchObject({ life: 'none', build: 3 });
    expect(taken.starts.size + taken.contexts.size).toBe(0);
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(3));
    expect(await send({ kind: 'takeBuild' })).toMatchObject({ kind: 'refused' });
  });

  it('keep the last good one when a build fails, marked stale, with the diagnostics', async () => {
    const { session, startMain, ended, view } = testing(buildOf(counting(1)));
    session.made(buildOf(program('live async fn main() -> Int: "one"')));
    const { build } = view.get();
    expect(build).toMatchObject({
      taken: { number: 1 },
      offered: undefined,
      latest: 2,
      stale: true,
    });
    expect(build?.diagnostics).toMatchObject([
      { severity: 'error', at: { module: '/pkg/main', line: 1 } },
    ]);
    await startMain();
    expect((await ended()).starts.get('main')?.returned).toEqual(int(1));
  });
});

describe('a stand-in', () => {
  it('shows what it published, and answers a command sent to it', async () => {
    const { startMain, ended, done, send, until } = testing(buildOf(fixtureProgram, [mailHost()]));
    const loaded = await until(
      'the mail to load',
      (viewed) => viewed.standIns.get('mail')?.state !== undefined,
    );
    expect(loaded.standIns.get('mail')).toMatchObject({
      host: '/pkg/host/mail.ts',
      summary: 'Outgoing mail, kept in memory',
      state: { sent: [], holding: false },
      needsPerson: false,
    });
    expect(loaded.standIns.get('mail')?.panels.map(({ id, title }) => [id, title])).toEqual([
      ['outbox', 'Outbox'],
      ['held', 'Held mail'],
    ]);
    expect(loaded.standIns.get('mail')?.panels[0]?.page).toMatch(outboxPage);
    await startMain();
    const { standIns } = await ended();
    expect(standIns.get('mail')?.state).toEqual({
      sent: [
        { to: 'ada@example.com', body: 'Welcome' },
        { to: 'ada@example.com', body: 'Still there?' },
      ],
      holding: false,
    });
    // Its run ended: it has what was last published, and takes no command.
    expect(await send({ kind: 'standIn', id: 'mail', command: { kind: 'clear' } })).toMatchObject({
      kind: 'refused',
    });
    await done({ kind: 'tryAgain' });
    await until(
      'the mail to load anew',
      ({ standIns: anew }) => anew.get('mail')?.state !== undefined,
    );
    expect(await done({ kind: 'standIn', id: 'mail', command: { kind: 'hold', next: true } })).toBe(
      2,
    );
    const holding = await until(
      'it to hold',
      ({ standIns: now }) => now.get('mail')?.needsPerson === true,
    );
    expect(holding.standIns.get('mail')?.state).toMatchObject({ holding: true });
    const unknown = await send({ kind: 'standIn', id: 'mail', command: { kind: 'shred' } });
    expect(unknown).toEqual({ kind: 'refused', why: "The mail takes no 'shred'." });
  });
});
