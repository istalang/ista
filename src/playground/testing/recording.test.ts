/**
 * The testing entry (docs/work/playground/design.md §4.3), on the fixture plug-in: its host half
 * tested with a recording `base`, its panels' reports with a recording `session`, and its externs
 * run with `connect` never called, as any run without a playground has them.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { encodedLines } from '../../compiler/compile.test-kit.ts';
import { hostsTogether } from '../../runtime/host/boundary/host-modules.ts';
import { pacedTest } from '../../runtime/host/entries/paced-run.test-kit.ts';
import type { PlaygroundPart } from '../runner/stand-in.ts';
import { report as heldReport } from './fixture/host/held-panel.ts';
import type { MailState } from './fixture/host/mail.ts';
import { report as outboxReport } from './fixture/host/outbox-panel.ts';
import { fixtureProgram, mailHost } from './fixture.test-kit.ts';
import { recordingBase, recordingCall } from './recording-base.ts';
import { recordingSession } from './recording-session.ts';

type Send = (to: string, body: string, call: unknown) => Promise<unknown>;

/** The fixture's mail host, loaded anew: its externs and its playground part. */
async function mail() {
  const loaded = (await import(mailHost().url)) as {
    readonly default: Record<string, (...given: never[]) => unknown>;
    readonly playground: PlaygroundPart;
  };
  const externs = loaded.default;
  return {
    send: externs['/pkg/main.send(String, String)'] as unknown as Send,
    sent: externs['/pkg/main.sent()'] as unknown as () => bigint,
    playground: loaded.playground,
  };
}

describe('a recording base', () => {
  it('records what a host half published, described and held, and sends it commands', async () => {
    const { send, playground } = await mail();
    const recording = recordingBase();
    playground.connect?.(recording.base);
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
