/**
 * The run of a session (docs/arch/playground.md, Builds, The run): how it ends, what a start
 * does after it, contexts served once `main` returned, a `connect` that threw, and a stand-in's state and commands.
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
    const { logs, moments } = await ended();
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
    const { logs } = await ended();
    expect(logs[0]?.at).toBe(startedAt + 5 + 60_000);
  });

  it('that is over is told the pause chosen for the next run, which starts paused by it', async () => {
    const { startMain, done, ended, until, view } = testing(fixtureBuild());
    await startMain();
    const first = await ended();
    await done({ kind: 'pause' });
    expect(view.get().run).toMatchObject({ life: 'ended', paused: true });
    await done({ kind: 'play' });
    expect(view.get().run).toMatchObject({ life: 'ended', paused: false });
    await done({ kind: 'pause' });
    await startMain();
    const { run } = await until('a step held by the pause', ({ next }) => next?.step !== undefined);
    expect(run?.run).not.toBe(first.run?.run);
    expect(run).toMatchObject({ life: 'live', paused: true });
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
    expect(run?.end).toMatchObject({ how: 'panicked', by: { start: 'main' }, message: 'no' });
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
