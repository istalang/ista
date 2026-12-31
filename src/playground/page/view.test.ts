/**
 * A page's view (view.ts) and what a panel gets of it (panel-session.ts): the projection of a
 * session's events over a transport, the page's own selection, and one stand-in's `session`.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { standingLine } from '../history/looking.ts';
import { passingKept, protocolVersion } from '../protocol/agreed.ts';
import type { Hello } from '../protocol/page-events.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { EventLog } from '../session/event-log.ts';
import { sessionTest } from '../session/session.test-kit.ts';
import { report as heldReport } from '../testing/fixture/host/held-panel.ts';
import type { MailState } from '../testing/fixture/host/mail.ts';
import { report as outboxReport } from '../testing/fixture/host/outbox-panel.ts';
import { fixtureBuild } from '../testing/fixture.test-kit.ts';
import { nothingProjected, projected } from './held/projection.ts';
import { panelKey } from './local-addresses.ts';
import { type PanelSession, panelSessionOf } from './panels/panel-session.ts';
import { sessionTransport } from './session-transport.ts';
import type { SessionLost } from './transport.ts';
import { type Viewed, viewOf } from './view.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

const mailSession = (view: ReturnType<typeof viewOf>, panel = 'outbox') =>
  panelSessionOf(view, 'mail', panelKey('mail', panel)) as PanelSession<MailState>;

describe("a page's view", () => {
  it('is what any page reads of the same events: a second one, listening late, holds the same', async () => {
    const { session, startMain, ended, view } = testing(fixtureBuild());
    await startMain();
    await ended();
    const second = viewOf(sessionTransport(session));
    const { position: _p, selection: _, opened: __, source: ___, ...first } = view.get();
    expect(second.get()).toMatchObject({ ...first, last: first.last });
    expect([...second.get().calls.keys()]).toEqual([1, 2, 3]);
    second.close();
  });

  it('that stayed holds the logs one that comes back does, the last of them', () => {
    const events = new EventLog('s');
    let stayed = nothingProjected;
    const stop = events.listen(undefined, (event) => {
      stayed = projected(stayed, event);
    });
    for (let line = 0; line < passingKept + 5; line += 1) {
      events.emit({
        kind: 'log',
        order: line + 1,
        level: 'info',
        text: String(line),
        fields: '{}',
        by: { start: 'main' },
        at: 0,
        where: { before: 0 },
        site: undefined,
      });
    }
    stop();
    let back = nothingProjected;
    events.listen(undefined, (event) => {
      back = projected(back, event);
    })();
    expect(stayed.logs).toHaveLength(passingKept);
    expect(stayed.logs[0]?.text).toBe('5');
    expect(back.logs).toEqual(stayed.logs);
  });

  it('holds that its session is lost until it is heard from again, and asks its transport to try', () => {
    let lose: (why: SessionLost) => void = () => undefined;
    let hear: (event: Hello) => void = () => undefined;
    let retries = 0;
    const view = viewOf({
      send: () => new Promise(() => undefined),
      events: (_after, heard, lost = () => undefined) => {
        hear = heard;
        lose = lost;
      },
      retry: () => {
        retries += 1;
      },
      close: () => undefined,
    });
    hear({ kind: 'hello', protocol: protocolVersion, session: 'one', resumed: false });
    expect(view.get().lost).toBeUndefined();
    lose('otherVersion');
    expect(view.get()).toMatchObject({ lost: 'otherVersion', session: 'one' });
    view.retry();
    expect(retries).toBe(1);
    hear({ kind: 'hello', protocol: protocolVersion, session: 'one', resumed: true });
    expect(view.get()).toMatchObject({ lost: undefined, session: 'one' });
    view.close();
  });

  it('goes on from the last event a page heard, and starts over for another session', async () => {
    const { session, startMain, ended, view } = testing(fixtureBuild());
    await startMain();
    await view.send({ kind: 'pause' });
    const paused = view.get();
    let resumed = paused as ReturnType<typeof projected>;
    const hellos: boolean[] = [];
    const stop = session.listen(paused.last, (heard) => {
      if (heard.kind === 'hello') {
        hellos.push(heard.resumed);
      }
      resumed = projected(resumed, heard);
    });
    await view.send({ kind: 'play' });
    await ended();
    stop();
    const { position: _p, selection: _, opened: __, source: ___, ...whole } = view.get();
    expect(hellos).toEqual([true]);
    expect(resumed).toEqual(whole);
    const other = projected(whole, {
      kind: 'hello',
      protocol: protocolVersion,
      session: 'another',
      resumed: false,
    });
    expect(other).toEqual({ ...nothingProjected, session: 'another' });
  });

  it("keeps the page's own selection, and drops it with the run it was of", async () => {
    const { startMain, ended, until, view } = testing(fixtureBuild());
    await startMain();
    const first = await ended();
    view.select({ context: 'welcome' });
    view.open('held', 3);
    view.openSource({ module: '/pkg/main', line: 23, column: 3 });
    expect(view.get()).toMatchObject({
      selection: { context: 'welcome' },
      opened: { panel: 'held', item: 3 },
    });
    expect(view.get().calls).toBe(first.calls);
    await startMain();
    const next = await until('the next run', ({ run }) => run?.run !== first.run?.run);
    expect(next.selection).toBeUndefined();
    expect(next.opened).toBeUndefined();
    expect(next.source).toBeUndefined();
  });
});

const isMainWaiting = ({ moments }: Viewed) =>
  moments.some(({ stream, what }) => stream === 'start:main' && what.kind === 'awaited');

describe('the line a link went to', () => {
  const link = { module: '/pkg/main', line: 5, column: 1 };

  it('is held until the page moves: another place, another context, or the run going on', async () => {
    const { view, startMain, until, ended } = testing(fixtureBuild());
    await view.send({ kind: 'pause' });
    await startMain();
    await until('main to wait', isMainWaiting);
    view.openSource(link);
    expect(view.get().source).toEqual(link);
    view.select({ start: 'main' });
    expect(view.get().source).toBeUndefined();
    view.openSource(link);
    view.look({ run: view.get().run?.run ?? 0, moment: 1 });
    expect(view.get().source).toBeUndefined();
    view.openSource(link);
    view.look(undefined);
    view.openSource(link);
    await view.send({ kind: 'play' });
    await ended();
    expect(view.get().source).toBeUndefined();
  });
});

describe('the line stood on at the present', () => {
  it('is where what is selected waits, by the run paused or playing, and none once it is over', async () => {
    const { view, startMain, until, ended } = testing(fixtureBuild());
    const lineOf = () => standingLine(view.get())?.line;
    await view.send({ kind: 'pause' });
    await startMain();
    await until('main to wait', isMainWaiting);
    view.select({ start: 'main' });
    expect(lineOf()).toBe(24);
    view.select({ context: 'welcome' });
    expect(lineOf()).toBe(18);
    await view.send({ kind: 'play' });
    await ended();
    expect(lineOf()).toBeUndefined();
  });
});

describe('the line stood on by what ran lines while it waited', () => {
  it('is still where it waits, and none of a context that returned and was saved', () => {
    const at = (line: number) => ({
      module: '/pkg/main',
      function: '/pkg/main.main',
      line,
      column: 1,
      whose: 'author' as const,
    });
    const moment = (
      stream: string,
      kind: 'awaited' | 'ran' | 'saved',
      line: number,
      number: number,
    ) => ({
      kind: 'moment' as const,
      moment: number,
      stream,
      step: number,
      at: 0,
      site: at(line),
      what: { kind },
      stood: { state: 'waiting' as 'waiting' | 'returned', waits: [] },
    });
    const run = { life: 'live', paused: false };
    // `main` awaits on line 22, its context on 30, then `main` runs the call of that context.
    const moments = [
      moment('start:main', 'awaited', 22, 0),
      moment('context:job', 'awaited', 30, 1),
      moment('start:main', 'ran', 22, 2),
    ];
    const lineOf = (selection: RanBy | undefined, told = moments) =>
      standingLine({ moments: told, run, selection })?.line;
    expect(lineOf({ start: 'main' })).toBe(22);
    expect(lineOf({ context: 'job' })).toBe(30);
    expect(lineOf(undefined), 'whoever stopped last').toBe(30);
    const saved = moment('context:job', 'saved', 31, 3);
    const returned = [...moments, { ...saved, stood: { state: 'returned' as const, waits: [] } }];
    expect(lineOf(undefined, returned), 'whoever still waits').toBe(22);
    expect(lineOf({ context: 'job' }, returned)).toBeUndefined();
  });
});

describe('the place looked at', () => {
  /** A run of the fixture to its end, and the first moment of each of two streams in it. */
  async function lookedInto() {
    const { startMain, ended, until, view } = testing(fixtureBuild());
    await startMain();
    const { moments, run } = await ended();
    const placeIn = (stream: string) => ({
      run: run?.run ?? 0,
      moment: moments.findIndex((moment) => moment?.stream === stream),
    });
    return { startMain, until, view, run, placeIn };
  }
  const main = { start: 'main' };
  const welcome = { context: 'welcome' };

  it('selects the context it is in, wherever it moves', async () => {
    const { view, placeIn } = await lookedInto();
    view.select(welcome);
    view.look(placeIn('start:main'));
    expect(view.get().selection).toEqual(main);
    view.look(placeIn('context:welcome'));
    expect(view.get().selection).toEqual(welcome);
    expect(mailSession(view).selection).toEqual(welcome);
  });

  it('stays at a selection made by hand, which holds until the place next moves', async () => {
    const { view, placeIn } = await lookedInto();
    const place = placeIn('start:main');
    view.look(place);
    view.select(welcome);
    expect(view.get()).toMatchObject({ position: place, selection: welcome });
    view.select(undefined);
    expect(view.get().selection).toBeUndefined();
    view.look(placeIn('start:main'));
    expect(view.get().selection).toEqual(main);
  });

  it('leaves selected at the present what was last selected by hand', async () => {
    const { view, placeIn } = await lookedInto();
    view.look(placeIn('context:welcome'));
    view.look(undefined);
    expect(view.get()).toMatchObject({ position: undefined, selection: undefined });
    view.select(main);
    view.look(placeIn('context:welcome'));
    view.look(undefined);
    expect(view.get().selection).toEqual(main);
  });

  it('is of the run held: another run ends it, and a place not of it is ignored', async () => {
    const { startMain, until, view, run, placeIn } = await lookedInto();
    const place = placeIn('context:welcome');
    view.look({ ...place, moment: view.get().moments.length });
    expect(view.get().position).toBeUndefined();
    view.look(place);
    await startMain();
    const next = await until('the next run', (viewed) => viewed.run?.run !== run?.run);
    expect(next).toMatchObject({ position: undefined, selection: undefined });
    view.look(place);
    expect(view.get()).toMatchObject({ position: undefined, selection: undefined });
  });
});

describe("a panel's session", () => {
  it('reads its stand-in: the state published, its own calls, the run, and the contexts', async () => {
    const { startMain, ended, view } = testing(fixtureBuild());
    await startMain();
    await ended();
    const session = mailSession(view);
    expect(session.state?.sent).toHaveLength(2);
    expect(session.run).toEqual({ life: 'ended', build: 1 });
    expect(session.calls.map(({ call }) => call)).toEqual([1, 2, 3]);
    expect(session.manifest?.externs.map(({ key }) => key)).toContain('/pkg/main.sent()');
    expect([...session.starts.values()].map(({ name, state }) => [name, state])).toEqual([
      ['main', 'returned'],
    ]);
    expect([...session.contexts].map(([name, { waits }]) => [name, waits.length])).toEqual([
      ['welcome', 0],
      ['welcome/1', 0],
    ]);
    expect(outboxReport(session)).toEqual({ count: 2, elsewhere: 0, attention: false });
    // A selection covers what it started: `welcome` its own mail and that of `welcome/1`.
    view.select({ context: 'welcome' });
    expect(outboxReport(mailSession(view))).toEqual({ count: 2, elsewhere: 1, attention: false });
    view.select({ context: 'welcome/1' });
    expect(outboxReport(mailSession(view))).toEqual({ count: 2, elsewhere: 2, attention: false });
  });

  it('sends its commands, starts and selects through the page, and gets the item it was opened at', async () => {
    const { until, leftToPerson, view } = testing(fixtureBuild());
    await until('the mail to load', ({ standIns }) => standIns.has('mail'));
    const held = await mailSession(view).send({ kind: 'hold', next: true });
    expect(held).toEqual({ kind: 'done', result: 0 });
    expect(await mailSession(view).start('/pkg/main.main()')).toEqual({
      kind: 'done',
      result: { ran: { start: 'main' } },
    });
    await leftToPerson(1);
    expect(mailSession(view).run.life).toBe('playing');
    expect(heldReport(mailSession(view, 'held'))).toEqual({
      count: 1,
      elsewhere: 0,
      attention: true,
    });
    mailSession(view).open('held', 1);
    mailSession(view).select({ start: 'main' });
    expect(mailSession(view, 'held').item).toBe(1);
    expect(mailSession(view, 'outbox').item).toBeUndefined();
    expect(mailSession(view).selection).toEqual({ start: 'main' });
    // `main` started the context that asked: the call is inside the selection, as the built-in panels count it.
    expect(heldReport(mailSession(view, 'held')).elsewhere).toBe(0);
    const refused = await mailSession(view).call('nobody', '/pkg/main.main()');
    expect(refused).toMatchObject({ kind: 'refused' });
  });
});
