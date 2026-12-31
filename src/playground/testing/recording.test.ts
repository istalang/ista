/**
 * The testing entry (docs/arch/playground-plugins.md), on the fixture plug-in: its host half
 * tested with a recording `base`, its panels' reports with a recording `session`, and its externs
 * run with `connect` never called, as any run without a playground has them.
 */

import { describe, expect, it, vi } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { encodedLines } from '../../compiler/compile.test-kit.ts';
import type { ProgramInterface } from '../../definition/formats/interface.ts';
import { hostsTogether } from '../../runtime/host/boundary/host-modules.ts';
import type { HostCall, HostExterns } from '../../runtime/host/boundary/host-natives.ts';
import { pacedTest } from '../../runtime/host/entries/paced-run.test-kit.ts';
import type { PlaygroundPart } from '../runner/stand-ins/stand-in.ts';
import { report as heldReport } from './fixture/host/held-panel.ts';
import type { MailState } from './fixture/host/mail.ts';
import { report as outboxReport } from './fixture/host/outbox-panel.ts';
import { fixtureBuild, fixtureProgram, mailHost } from './fixture.test-kit.ts';
import { recordingBase, recordingCall } from './recording-base.ts';
import { recordingSession } from './recording-session.ts';

type Send = (to: string, body: string, call: unknown) => Promise<unknown>;

/** The fixture's interface, as its build gives it. */
function fixtureInterface(): ProgramInterface {
  const build = fixtureBuild();
  if (build.kind !== 'built') {
    throw new Error('The fixture does not build.');
  }
  return build.interface;
}

/**
 * The fixture's mail host, loaded anew and connected to a recording base: its externs as the base
 * binds them, and what the base recorded.
 */
async function mail() {
  const loaded = (await import(mailHost().url)) as {
    readonly default: HostExterns;
    readonly playground: PlaygroundPart;
  };
  const recording = recordingBase({ manifest: fixtureInterface() });
  loaded.playground.connect?.(recording.base);
  const externs = recording.externs(loaded.default);
  return {
    recording,
    send: externs['/pkg/main.send(String, String)'] as unknown as Send,
    sent: externs['/pkg/main.sent()'] as unknown as () => bigint,
  };
}

describe('a recording base', () => {
  it('records what a host half published, described and held, and sends it commands', async () => {
    const { send, recording } = await mail();
    expect(recording.published).toEqual([{ sent: [], holding: false }]);
    const first = recordingCall();
    expect(await send('ada@example.com', 'Welcome', first.call)).toEqual({
      _type: 'Ok',
      value: { id: 1n },
    });
    expect(recording.described.get(first.call)).toEqual({ title: 'Mail to ada@example.com' });
    expect(recording.published.at(-1)).toMatchObject({ sent: [{ to: 'ada@example.com' }] });
    expect(await recording.command({ kind: 'hold', next: true })).toBe(1);
    expect(recording.needsPerson).toBe(true);
    const second = recordingCall('welcome');
    send('ada@example.com', 'Still there?', second.call).catch(() => undefined);
    expect(recording.held).toEqual([second.call]);
    expect(second.resolved).toEqual([]);
    await expect(recording.command({ kind: 'shred' })).rejects.toThrow("takes no 'shred'");
  });

  it('refuses a hold a run refuses: a call that gives no future, and one no module was handed', async () => {
    const { recording } = await mail();
    const count = recordingCall();
    const counted = recording.externs({
      '/pkg/main.sent()': (call: HostCall) => recording.base.hold(call),
    });
    expect(() => (counted['/pkg/main.sent()'] as (call: HostCall) => unknown)(count.call)).toThrow(
      "gives no future, which can't be left open",
    );
    expect(() => recording.base.hold(recordingCall().call)).toThrow('no call of its own');
  });

  it('publishes what a reading gives, the last asking read after the one running', async () => {
    const { base, published } = recordingBase();
    const readings: (() => void)[] = [];
    let read = 0;
    const again = base.publishes(() => {
      read += 1;
      const state = read;
      return new Promise((resolve) => {
        readings.push(() => resolve(state === 2 ? undefined : { read: state }));
      });
    });
    again();
    again();
    again();
    // One reading runs: the two askings since are one more reading, and a third after it.
    expect(read).toBe(1);
    readings[0]?.();
    await vi.waitFor(() => expect(read).toBe(2));
    again();
    readings[1]?.();
    await vi.waitFor(() => expect(read).toBe(3));
    readings[2]?.();
    // The second gave nothing, which leaves what the first published.
    await vi.waitFor(() => expect(published).toEqual([{ read: 1 }, { read: 3 }]));
  });

  it('tells a hearing what a module was asked and what it gave, and gives the folder it was given', async () => {
    const { base, externs } = recordingBase({ scratch: '/tmp/kept' });
    const heard: unknown[] = [];
    base.hears({
      asked: ({ key, arguments: passed }) => heard.push(['asked', key, passed]),
      settled: ({ key }, gave) => heard.push(['settled', key, gave]),
    });
    const { double, later } = externs({
      double: (value: number) => value * 2,
      later: (value: number) => Promise.resolve(value + 1),
    }) as { readonly [Key in 'double' | 'later']: (value: number, call: HostCall) => unknown };
    expect(double(2, recordingCall().call)).toBe(4);
    expect(await later(2, recordingCall().call)).toBe(3);
    expect(heard).toEqual([
      ['asked', 'double', [2]],
      ['settled', 'double', 4],
      ['asked', 'later', [2]],
      ['settled', 'later', 3],
    ]);
    expect(base.scratch?.()).toBe('/tmp/kept');
  });

  it('drops what a hearing throws: the module is called and answers as if unheard', async () => {
    const { base, externs } = recordingBase();
    const failing = () => {
      throw new Error('a hearing gone wrong');
    };
    base.hears({ asked: failing, settled: failing });
    const { double, later } = externs({
      double: (value: number) => value * 2,
      later: (value: number) => Promise.resolve(value + 1),
    }) as { readonly [Key in 'double' | 'later']: (value: number, call: HostCall) => unknown };
    expect(double(2, recordingCall().call)).toBe(4);
    expect(await later(2, recordingCall().call)).toBe(3);
    // The promise's hearing has run by now, and rejected nothing (vitest fails on one unhandled).
    await new Promise((passed) => setTimeout(passed, 0));
    expect(recordingBase().base.scratch).toBeUndefined();
  });

  it('records what a host half asks of the program, and answers its calls as the test says', async () => {
    const recording = recordingBase({ called: ({ arguments: [number] }) => Number(number) + 1 });
    recording.base.app.start('/pkg/main.main()');
    expect(await recording.base.app.call('taker', '/pkg/main.give(Int)', [41])).toBe(42);
    expect(recording.asked).toEqual([
      { kind: 'start', function: '/pkg/main.main()', arguments: [] },
      { kind: 'call', context: 'taker', function: '/pkg/main.give(Int)', arguments: [41] },
    ]);
    expect(recording.base.manifest.externs).toEqual([]);
    await expect(recording.command('anything')).rejects.toThrow('takes no commands');
  });
});

describe('a recording call', () => {
  it('takes one value through its resolver, and none once it was let go of', () => {
    const answered = recordingCall();
    const resolver = answered.call.resolver();
    expect(resolver.tryResolve(1)).toBe(true);
    expect(resolver.tryResolve(2)).toBe(false);
    expect(answered.resolved).toEqual([1]);
    const dropped = recordingCall();
    let cancelled = 0;
    dropped.call.resolver().onCancel(() => {
      cancelled += 1;
    });
    dropped.cancel();
    expect(cancelled).toBe(1);
    expect(dropped.call.resolver().tryResolve(1)).toBe(false);
    expect(dropped.resolved).toEqual([]);
  });
});

describe('a recording session', () => {
  it("gives a panel's report what the test states, and records what a panel did", async () => {
    const state: MailState = { sent: [{ to: 'ada@example.com', body: 'Welcome' }], holding: true };
    const { session, did } = recordingSession<MailState>(
      { state, selection: { context: 'welcome' } },
      () => 3,
    );
    expect(outboxReport(session)).toEqual({ count: 1, elsewhere: 0, attention: true });
    expect(heldReport(session)).toEqual({ count: 0, elsewhere: 0, attention: false });
    expect(await session.send({ kind: 'clear' })).toEqual({ kind: 'done', result: 3 });
    session.select({ start: 'main' });
    session.open('held', 4);
    await session.start('/pkg/main.main()');
    expect(await session.call('taker', '/pkg/main.give(Int)', [1])).toEqual({
      kind: 'done',
      result: { json: '3' },
    });
    expect(did.map(({ kind }) => kind)).toEqual(['send', 'select', 'open', 'start', 'call']);
    expect(did[0]).toEqual({ kind: 'send', command: { kind: 'clear' } });
    expect(session.run).toEqual({ life: 'none', build: undefined });
  });
});

describe('a host module with a playground part', () => {
  it('runs with connect never called, as under ista run: its externs alone', async () => {
    const host = mailHost();
    const { externs, playgrounds, problems } = await hostsTogether([host], {});
    expect(problems).toEqual([]);
    expect(playgrounds.map(({ host: listed }) => listed)).toEqual([host.host]);
    const lines = fixtureProgram.split('\n').filter((line) => line !== runtimeImport);
    const { run, clock, ends } = pacedTest(encodedLines(runtimeImport, ...lines), { externs });
    run.start('main');
    // Every timer waiting is let through, the clock at each, until nothing is left to fire.
    const outcome = await run.drive(() => {
      const [timer] = run.timers();
      if (timer === undefined) {
        return Promise.resolve(run.running.length === 0 ? 'idle' : undefined);
      }
      clock.set(timer.at);
      run.fire(timer);
      return Promise.resolve(undefined);
    });
    expect(outcome).toBe('idle');
    expect(ends.get('main')).toBe('finished');
    const sent = externs['/pkg/main.sent()'] as unknown as () => bigint;
    expect(sent()).toBeGreaterThanOrEqual(1n);
  });
});
