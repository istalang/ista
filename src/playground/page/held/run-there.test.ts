/**
 * A run as it stood at a place (run-there.ts), over one run walked back: what had not happened
 * yet is gone, what ended later is open, and at the present it is what the session tells.
 */

import { afterEach, describe, expect, it } from 'vitest';
import type { EventOf } from '../../protocol/page-events.ts';
import { sessionTest, startedAt } from '../../session/session.test-kit.ts';
import type { MailState } from '../../testing/fixture/host/mail.ts';
import { buildOf, mailHost, program } from '../../testing/fixture.test-kit.ts';
import { type PanelSession, panelSessionOf } from '../panel-session.ts';
import { runThere } from './run-there.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

afterEach(() => tested?.close());

const hour = 3_600_000;

/**
 * `main` asks for leave in a context, which sets a reminder going in another, waits for a person
 * to approve, then mails. The reminder's hour passes before the person answers.
 */
const leave = program(
  "from '/std/log' import * as log",
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  '',
  'struct Receipt { id: Int }',
  'extern live async fn send(to: String, body: String) -> Result<Receipt, String>',
  'extern live async fn approve(days: Int) -> Int',
  '',
  'ista async fn reminder() -> Int:',
  '  await time.delay(1h)',
  '  log.info("reminding")',
  '  1',
  '',
  'ista async fn leave(days: Int) -> Int:',
  '  log.info("asking")',
  '  _ = spawn reminder()',
  '  const approved = await runtime.delegate approve(days)',
  '  log.info("approved")',
  '  match await runtime.delegate send("ada@example.com", "Approved"):',
  '    case Ok(receipt): approved + receipt.id',
  '    case Err(_): 0',
  '',
  'live async fn main() -> Int:',
  '  log.info("starting")',
  '  await runtime.once("leave") leave(3)',
);

const lines = { reminding: 11, asking: 15, approved: 18, mailing: 19, starting: 24 };
const [main, asker] = ['start:main', 'context:leave'];

/** The run to its end: the reminder's hour passed, then the person approved. */
async function ran() {
  tested = sessionTest(buildOf(leave, [mailHost()]));
  const { startMain, leftToPerson, until, done, ended, view } = tested;
  await startMain();
  await leftToPerson(1);
  await until('the reminder to await its hour', ({ timers }) => timers.length === 1);
  await done({ kind: 'clock', move: { by: hour } });
  await until('the reminder to return', ({ logs }) =>
    logs.some(({ text }) => text === 'reminding'),
  );
  await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '2' } });
  const { moments, run } = await ended();
  const of = (stream: string) => moments.filter((moment) => moment.stream === stream);
  const reminder = moments.find(({ stream }) => stream !== main && stream !== asker)?.stream ?? '';
  /** Looks at `place`: the run as it stood there, and the mail's panel there. */
  const lookAt = (place: { readonly moment: number; readonly step?: number } | undefined) => {
    view.look(place && { run: run?.run ?? 0, ...place });
    // A place the view ignored would leave the last one looked at, and its run read as this one's.
    if (view.get().position?.moment !== place?.moment) {
      throw new Error(`No such place: ${JSON.stringify(place)}.`);
    }
    const there = runThere(view.get());
    return {
      there,
      texts: there.logs.map(({ text }) => text),
      mail: panelSessionOf(view, 'mail', 'outbox') as PanelSession<MailState>,
    };
  };
  /** The place of the line `line` of `stream`: where it last began, in the stretch that ran it. */
  const lineOf = async (stream: string, line: number) => {
    const { steps } = await done({ kind: 'steps', stream, from: 0, to: 9999 });
    const { step = -1 } =
      steps.findLast((told) => told.kind === 'statement' && told.site?.line === line) ?? {};
    const owner = of(stream).find((moment) => (moment.step ?? -1) >= step);
    if (step < 0 || owner === undefined) {
      throw new Error(`Line ${line} of ${stream} is no place.`);
    }
    return { moment: owner.moment, step };
  };
  const first = (stream: string, kind: EventOf<'moment'>['what']['kind']) =>
    of(stream).find(({ what }) => what.kind === kind)?.moment ?? -1;
  return { view, lookAt, lineOf, first, reminder, reminderName: reminder.slice('context:'.length) };
}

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
    expect(waiting.timers).toEqual([
      expect.objectContaining({ of: { context: reminderName }, at: startedAt + hour, due: false }),
    ]);

    const { there: returned } = lookAt({ moment: first(reminder, 'returned') });
    expect(returned.clock).toBe(startedAt + hour);
    expect(returned.timers).toEqual([]);
    expect(returned.contexts.get('leave')).toMatchObject({
      state: 'waiting',
      waits: [{ call: 1 }],
    });
    expect(returned.starts.get('main')).toMatchObject({ state: 'waiting' });

    // In its own stretch a stream runs, whatever it came to.
    const mailing = lookAt(await lineOf(asker, lines.mailing)).there;
    expect(mailing.contexts.get('leave')).toMatchObject({ state: 'running', waits: [] });
    expect(mailing.contexts.get(reminderName)?.returned).toBeDefined();
  });

  it("gives a plug-in's panel its stand-in's state and calls of then", async () => {
    const { lookAt, lineOf } = await ran();
    const before = lookAt(await lineOf(asker, lines.mailing)).mail;
    expect(before.state).toEqual({ sent: [], holding: false });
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
    expect(there.timers).toEqual([]);
    expect([...there.contexts.values()].map(({ state }) => state)).toEqual([
      'returned',
      'returned',
    ]);
  });
});
