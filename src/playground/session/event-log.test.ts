/**
 * A session's numbered events (event-log.ts): a page that comes back goes on from the last it
 * heard, or is given what stands, and a thing told to stand as it already does is not told again.
 */

import { describe, expect, it } from 'vitest';
import { protocolVersion, standInStatesKept } from '../protocol/agreed.ts';
import type { EventBody, Hello, SessionEvent } from '../protocol/page-events.ts';
import { EventLog } from './event-log.ts';

const clock = (now: number): EventBody => ({ kind: 'clock', now, started: 0 });

const log = (text: string): EventBody => ({
  kind: 'log',
  order: 1,
  level: 'info',
  text,
  fields: '{}',
  by: { start: 'main' },
  at: 0,
  where: { before: 0 },
  site: undefined,
});

const panel = (attempt: number): EventBody => ({ kind: 'panel', panel: 'outbox', attempt });

/** What a listener from `after` hears: the stream's hello, then each event's id. */
function heardFrom(events: EventLog, after: string | undefined) {
  const heard: (Hello | SessionEvent)[] = [];
  const stop = events.listen(after, (event) => heard.push(event));
  const [hello, ...rest] = heard;
  return {
    hello,
    ids: () => heard.slice(1).map((event) => (event as SessionEvent).id),
    rest,
    stop,
  };
}

describe("a session's events", () => {
  it('are numbered from one, and told to every listener as they come', () => {
    const events = new EventLog('s');
    const { hello, ids, stop } = heardFrom(events, undefined);
    events.emit(log('one'));
    events.emit(log('two'));
    stop();
    events.emit(log('three'));
    expect(hello).toEqual({
      kind: 'hello',
      protocol: protocolVersion,
      session: 's',
      resumed: false,
    });
    expect(ids()).toEqual(['s:1', 's:2']);
  });

  it('go on from the last one a page heard, resumed', () => {
    const events = new EventLog('s');
    events.emit(log('one'));
    events.emit(log('two'));
    events.emit(log('three'));
    const { hello, ids } = heardFrom(events, 's:1');
    expect(hello).toMatchObject({ resumed: true });
    expect(ids()).toEqual(['s:2', 's:3']);
    expect(heardFrom(events, 's:3')).toMatchObject({ hello: { resumed: true }, rest: [] });
  });

  it('go on for a session whose id holds a colon', () => {
    const events = new EventLog('dev:4173');
    events.emit(log('one'));
    events.emit(log('two'));
    const { hello, ids } = heardFrom(events, 'dev:4173:1');
    expect(hello).toMatchObject({ resumed: true });
    expect(ids()).toEqual(['dev:4173:2']);
  });

  it("are given whole, not resumed, to a page of another session or one ahead of the log's", () => {
    const events = new EventLog('s');
    events.emit(log('one'));
    for (const after of ['other:1', 's:9', 's:x', 'nonsense']) {
      const { hello, ids } = heardFrom(events, after);
      expect(hello).toMatchObject({ session: 's', resumed: false });
      expect(ids()).toEqual(['s:1']);
    }
  });

  it('tell a thing only when it stands otherwise than last told', () => {
    const events = new EventLog('s');
    const { ids } = heardFrom(events, undefined);
    events.emit(clock(1));
    events.emit(clock(1));
    events.emit(clock(2));
    events.emit(log('same'));
    events.emit(log('same'));
    expect(ids()).toEqual(['s:1', 's:2', 's:3', 's:4']);
  });

  it('hold of a standing thing its latest event alone, which a page that heard an earlier one resumes by', () => {
    const events = new EventLog('s');
    events.emit(clock(1));
    events.emit(log('between'));
    events.emit(clock(2));
    events.emit(clock(3));
    expect(heardFrom(events, undefined).ids()).toEqual(['s:2', 's:4']);
    const { hello, rest } = heardFrom(events, 's:1');
    expect(hello).toMatchObject({ resumed: true });
    expect(rest).toEqual([
      { ...log('between'), id: 's:2' },
      { ...clock(3), id: 's:4' },
    ]);
  });

  it("hold a stand-in's last few events, so a page that comes late reads its state of a place", () => {
    const events = new EventLog('s');
    const published = (state: number): EventBody => ({
      kind: 'standIn',
      standIn: 'mail',
      host: '/pkg/mail',
      package: undefined,
      summary: undefined,
      panels: [],
      state,
      where: { before: state },
      needsPerson: false,
    });
    const told = Array.from({ length: standInStatesKept + 3 }, (_, state) => published(state));
    for (const event of told) {
      events.emit(event);
    }
    const { rest } = heardFrom(events, undefined);
    expect(rest.map((event) => 'state' in event && event.state)).toEqual(
      told.slice(3).map((event) => 'state' in event && event.state),
    );
    events.dropRun();
    expect(heardFrom(events, undefined).rest).toEqual([]);
  });

  it('hold the last moments only, and give the whole to a page that had not heard one dropped', () => {
    const events = new EventLog('s', 2);
    events.emit(clock(1));
    for (const text of ['one', 'two', 'three', 'four']) {
      events.emit(log(text));
    }
    // Numbers 2 and 3 were dropped: a page that heard through 3 lost nothing, one through 2 did.
    expect(heardFrom(events, 's:3')).toMatchObject({ hello: { resumed: true } });
    expect(heardFrom(events, 's:3').ids()).toEqual(['s:4', 's:5']);
    const behind = heardFrom(events, 's:2');
    expect(behind.hello).toMatchObject({ resumed: false });
    expect(behind.ids()).toEqual(['s:1', 's:4', 's:5']);
  });

  it('drop a run at a clean start, keeping what outlives one, and resume no page across it', () => {
    const events = new EventLog('s');
    events.emit(panel(1));
    events.emit(clock(1));
    events.emit(log('of the run'));
    events.emit(panel(2));
    events.dropRun();
    const { hello, rest } = heardFrom(events, 's:2');
    expect(hello).toMatchObject({ resumed: false });
    expect(rest).toEqual([{ ...panel(2), id: 's:4' }]);
    // The clock of the new run is told though it stands as the last run's did.
    events.emit(clock(1));
    expect(heardFrom(events, 's:4').ids()).toEqual(['s:5']);
  });
});
