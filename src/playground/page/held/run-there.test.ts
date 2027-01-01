/**
 * A run as it stood at a place (run-there.ts), over one run walked back: what had not happened
 * yet is gone, what ended later is open, and at the present it is what the session tells.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { callAwaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { sessionTest, startedAt } from '../../session/session.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { nothingProjected } from './projection.ts';
import { runThere } from './run-there.ts';
import { asker, hour, lines, main, ran } from './run-walked.test-kit.ts';
import { timersOf } from './timers-due.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

afterEach(() => tested?.close());

describe('a run walked back', () => {
  it('has a log from the line after the one that wrote it, in its own stream', async () => {
    const { lookAt, lineOf } = await ran();
    expect(lookAt(await lineOf(asker, lines.mailing)).texts).toEqual([
      'starting',
      'asking',
      'reminding',
      'approved',
    ]);
    expect(lookAt(await lineOf(asker, lines.approved)).texts).toEqual([
      'starting',
      'asking',
      'reminding',
    ]);
    expect(lookAt(await lineOf(asker, lines.asking)).texts).toEqual(['starting']);
    expect(lookAt(await lineOf(main, lines.starting)).texts).toEqual([]);
  });

  it('has a call from where it was asked, open until its answer passed', async () => {
    const { lookAt, lineOf, first, reminder } = await ran();
    const calls = (place: Parameters<typeof lookAt>[0]) =>
      [...lookAt(place).there.calls.values()].map(({ call, state, toAnswer, outcome }) => ({
        call,
        state,
        toAnswer,
        outcome,
      }));
    expect(calls(await lineOf(asker, lines.asking))).toEqual([]);
    // The reminder returned while the person had not answered.
    expect(calls({ moment: first(reminder, 'returned') })).toEqual([
      { call: 1, state: 'open', toAnswer: true, outcome: undefined },
    ]);
    expect(calls(await lineOf(asker, lines.mailing))).toEqual([
      { call: 1, state: 'done', toAnswer: false, outcome: { kind: 'value', json: '2' } },
    ]);
    expect(calls(undefined).map(({ call, state }) => ({ call, state }))).toEqual([
      { call: 1, state: 'done' },
      { call: 2, state: 'done' },
    ]);
  });

  it('has a context from where it began, standing as it did, and the timer it waited on', async () => {
    const { lookAt, lineOf, first, reminder, reminderName } = await ran();
    const starting = lookAt(await lineOf(main, lines.starting)).there;
    expect([...starting.contexts.keys()]).toEqual([]);
    expect(starting.starts.get('main')).toMatchObject({ state: 'running', waits: [] });

    const { there: waiting } = lookAt({ moment: first(reminder, 'awaited') });
    expect(waiting.contexts.get(reminderName)).toMatchObject({
      state: 'waiting',
      waits: [{ kind: 'timer', until: startedAt + hour }],
    });
    expect(waiting.clock).toBe(startedAt);
    expect(timersOf(waiting, 'atOnce')).toEqual([
      expect.objectContaining({
        of: { context: reminderName },
        at: startedAt + hour,
        stands: 'ahead',
      }),
    ]);

    const { there: returned } = lookAt({ moment: first(reminder, 'returned') });
    expect(returned.clock).toBe(startedAt + hour);
    expect(timersOf(returned, 'atOnce')).toEqual([]);
    expect(returned.contexts.get('leave')).toMatchObject({
      state: 'waiting',
      waits: [{ call: 1 }],
    });
    expect(returned.starts.get('main')).toMatchObject({ state: 'waiting' });

    // In its own stretch a stream runs, whatever it came to.
    const mailing = lookAt(await lineOf(asker, lines.mailing)).there;
    expect(mailing.contexts.get('leave')).toMatchObject({ state: 'running', waits: [] });
    expect(mailing.contexts.get(reminderName)).toMatchObject({
      state: 'returned',
      returned: { kind: 'int', text: '1' },
    });
  });

  it("gives a plug-in's panel its stand-in's state and calls of then", async () => {
    const { lookAt, lineOf } = await ran();
    const before = lookAt(await lineOf(asker, lines.mailing)).mail;
    expect(before.state).toEqual({ sent: [], holding: false });
    expect(before.isStateLost).toBe(false);
    expect(before.calls).toEqual([]);
    expect([...before.contexts.keys()]).toContain('leave');
    const now = lookAt(undefined).mail;
    expect(now.state?.sent).toEqual([{ to: 'ada@example.com', body: 'Approved' }]);
    expect(now.calls.map(({ call }) => call)).toEqual([2]);
  });

  it('is what the session tells at the present: all of it, the page holding the same', async () => {
    const { view, lookAt } = await ran();
    const { there, texts } = lookAt(undefined);
    expect(there).toBe(view.get());
    expect(texts).toEqual(['starting', 'asking', 'reminding', 'approved']);
    expect(timersOf(there, 'atOnce')).toEqual([]);
    expect([...there.contexts.values()].map(({ state }) => state)).toEqual([
      'returned',
      'returned',
    ]);
  });
});

describe('a run looked back at, from what a page holds', () => {
  const moment = (number: number): EventOf<'moment'> => ({
    kind: 'moment',
    ranIn: [],
    moment: number,
    stream: 'start:main',
    step: number,
    at: number,
    site: undefined,
    what: { kind: 'began' },
    stood: { state: 'running', waits: [] },
  });
  const held = { ...nothingProjected, moments: [0, 1, 2, 3].map(moment) };
  const one = { kind: 'int', text: '1' } as const;
  const at = (place: number, more: Partial<typeof held>) =>
    runThere({ ...held, ...more, position: { run: 1, moment: place } });

  it('has a call open until it was answered, held until its answer passed', () => {
    const call: EventOf<'call'> = {
      kind: 'call',
      call: 1,
      order: 1,
      state: 'done',
      toAnswer: false,
      key: '/pkg/main.send()',
      waits: true,
      arguments: '[]',
      outcome: { kind: 'value', json: '1' },
      asked: 0,
      askedWhere: { before: 1 },
      answered: 1,
      answeredWhere: { before: 2 },
      answerer: { kind: 'service', host: '/pkg/mail' },
      endedWhere: { before: 3 },
      host: '/pkg/mail',
      by: { start: 'main' },
      site: undefined,
      authorSite: undefined,
    };
    const stood = (place: number) => at(place, { calls: new Map([[1, call]]) }).calls.get(1);
    expect(stood(0)).toBeUndefined();
    expect(stood(1)).toMatchObject({ state: 'open', toAnswer: false });
    expect(stood(1)?.outcome).toBeUndefined();
    expect(stood(2)).toMatchObject({ state: 'held', outcome: call.outcome });
    expect(stood(2)?.endedWhere).toBeUndefined();
    expect(stood(3)).toBe(call);
  });

  it("has a call the program let go of later open, the person's where it was left for them", () => {
    const asked = {
      kind: 'call',
      order: 1,
      state: 'withdrawn',
      key: '/pkg/main.ask()',
      waits: true,
      arguments: '[]',
      asked: 0,
      askedWhere: { before: 1 },
      endedWhere: { before: 3 },
      host: undefined,
      by: { start: 'main' },
      site: undefined,
      authorSite: undefined,
    } as const;
    const calls = new Map<number, EventOf<'call'>>([
      [1, { ...asked, call: 1, toAnswer: true }],
      [2, { ...asked, call: 2, toAnswer: false }],
    ]);
    const stood = (place: number, call: number) => at(place, { calls }).calls.get(call);
    expect(stood(2, 1)).toMatchObject({ state: 'open', toAnswer: true });
    expect(stood(2, 1)?.endedWhere).toBeUndefined();
    expect(stood(2, 2)).toMatchObject({ state: 'open', toAnswer: false });
    expect(stood(3, 1)).toBe(calls.get(1));
  });

  it('has a start and a context standing as their last moment by the place left them, whole', () => {
    const wait = {
      kind: 'timer',
      timer: 4,
      until: 9,
      since: 1,
      site: undefined,
      waypoint: 'w4',
      frame: 2,
    } as const;
    const waited = { state: 'waiting', waits: [wait] } as const;
    const rested = { state: 'resting', waits: [] } as const;
    const moments = [
      { ...moment(0), stood: waited },
      { ...moment(1), stream: 'context:job', stood: rested },
      // A save says how its stream stands as any moment does.
      { ...moment(2), what: { kind: 'saved' }, stood: waited } as const,
      moment(3),
    ];
    const named = {
      kind: 'start',
      name: 'main',
      function: '/pkg/main.main()',
      isMain: true,
    } as const;
    const job = { kind: 'context', name: 'job', parent: undefined } as const;
    const more = {
      moments,
      starts: new Map([
        ['main', { ...named, state: 'returned', waits: [], returned: one } as const],
      ]),
      contexts: new Map([['job', { ...job, state: 'returned', waits: [] } as const]]),
    };
    expect(at(0, more).starts.get('main')).toEqual({ ...named, ...waited });
    expect(at(0, more).contexts.has('job')).toBe(false);
    expect(at(2, more).starts.get('main')).toEqual({ ...named, ...waited });
    expect(at(2, more).contexts.get('job')).toEqual({ ...job, ...rested });
    expect(at(3, more).starts.get('main')).toEqual({ ...named, state: 'running', waits: [] });
  });

  it('has no stand-in whose telling of then was let go of, never one with no state', () => {
    const published = (state: number): EventOf<'standIn'> => ({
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
    const more = {
      standIns: new Map([['mail', published(3)]]),
      standInsBefore: new Map([['mail', [published(2)]]]),
    };
    expect(at(3, more).standIns.get('mail')?.state).toBe(3);
    expect(at(2, more).standIns.get('mail')?.state).toBe(2);
    expect(at(1, more).standIns.has('mail')).toBe(false);
  });
});

/** Two contexts going at once, each asking a person and logging either side of the answer. */
const two = program(
  "from '/std/log' import * as log",
  runtimeImport,
  'extern live async fn ask(question: String) -> Int',
  'ista async fn work(name: String) -> Int:',
  '  log.info(`in ${name}`)',
  '  const n = await runtime.delegate ask(name)',
  '  log.info(`after ${name}`)',
  '  n',
  'live async fn main() -> Int:',
  '  const a = runtime.once("a") work("a")',
  '  const b = runtime.once("b") work("b")',
  '  await a + await b',
);

/** The run as it stood at each of its moments, in order, the second question answered first. */
async function walked() {
  tested = sessionTest(buildOf(two));
  const { startMain, leftToPerson, contextIs, done, ended, view } = tested;
  await startMain();
  await leftToPerson(2);
  await done({ kind: 'answer', call: 2, outcome: { kind: 'value', json: '20' } });
  await contextIs('b', 'returned');
  await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '10' } });
  const { moments, run } = await ended();
  const places = moments.map(({ moment }) => {
    view.look({ run: run?.run ?? 0, moment });
    return runThere(view.get());
  });
  view.look(undefined);
  return { places, moments, now: runThere(view.get()) };
}

const standings = ({
  starts,
  contexts,
}: Pick<ReturnType<typeof runThere>, 'starts' | 'contexts'>) =>
  [...starts.values(), ...contexts.values()].map(
    ({ kind, name, state, waits, returned, error }) => ({
      kind,
      name,
      state,
      waits,
      returned,
      error,
    }),
  );

describe('every moment of a run, in order', () => {
  it('loses nothing that was there, and comes to what the session tells', async () => {
    const { places, now } = await walked();
    const grown = places.map(({ logs, calls, contexts }) => [
      logs.length,
      calls.size,
      contexts.size,
    ]);
    expect(grown).toEqual(
      grown.map((sizes, index) =>
        sizes.map((size, at) => Math.max(size, grown[index - 1]?.[at] ?? 0)),
      ),
    );
    const last = places.at(-1);
    expect(last?.logs).toEqual(now.logs);
    expect([...(last?.calls.values() ?? [])]).toEqual([...now.calls.values()]);
    expect(last && standings(last)).toEqual(standings(now));
  });

  it('says by each moment how its stream stood from it, its last as the session tells it standing', async () => {
    const { moments, now } = await walked();
    const last = [...now.starts.values(), ...now.contexts.values()].map(({ kind, name }) => {
      const { stood } = moments.findLast(({ stream }) => stream === `${kind}:${name}`) ?? {};
      return { kind, name, waits: [], returned: undefined, error: undefined, ...stood };
    });
    expect(last).toEqual(standings(now));
    // A stream runs from what set it going.
    const set = moments.filter(({ what }) => what.kind === 'began' || what.kind === 'answered');
    expect(set.map(({ stood }) => stood)).toEqual(set.map(() => ({ state: 'running', waits: [] })));
  });

  it('has each call awaited there, not passed yet to the code that made it: a question is seen before its answer', async () => {
    const { places } = await walked();
    // Open, or answered and held where its module answered before the runner went quiet.
    const awaitable = new Set(['open', 'held']);
    // A context awaits its job's call through the job, which the answer passes to first.
    const isThere = (kind: string, state: string | undefined) =>
      kind === 'job' ? state !== undefined : awaitable.has(state ?? '');
    const absent = places.flatMap(({ contexts, jobs, calls }, moment) =>
      [...contexts.values(), ...jobs.values()].flatMap(({ kind: whose, waits }) =>
        waits
          .filter((wait) => {
            const call = callAwaited(wait);
            return call !== undefined && !isThere(wait.kind, calls.get(call)?.state);
          })
          .map(
            (wait) =>
              `moment ${moment}: a ${whose} awaits call ${callAwaited(wait)}, ${calls.get(callAwaited(wait) ?? 0)?.state ?? 'not there'}`,
          ),
      ),
    );
    expect(absent).toEqual([]);
    // The person's is seen open; the mail's, which its module answers at once, held at least.
    const seen = (call: number, states: readonly string[]) =>
      places.some(({ calls }) => states.includes(calls.get(call)?.state ?? ''));
    expect([seen(1, ['open']), seen(2, [...awaitable])]).toEqual([true, true]);
  });
});
