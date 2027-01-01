/**
 * One real run walked back, for the tests of what stood at a place (run-there.ts) and of the
 * panels that show it (playground/panels): a program that logs, leaves a call for a person, begins
 * contexts and awaits a timer, run to its end, with the places of its lines and moments.
 */

import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { whenTestDone } from '../../../../test/teardowns.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { streamOf } from '../../protocol/ran-by.ts';
import { sessionTest } from '../../session/session.test-kit.ts';
import type { MailState } from '../../testing/fixture/host/mail.ts';
import { mailHost } from '../../testing/fixture.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { type PanelSession, panelSessionOf } from '../panels/panel-session.ts';
import { runThere } from './run-there.ts';
import { timersOf } from './timers-due.ts';

export const hour = 3_600_000;

/**
 * `main` asks for leave in a context, which sets a reminder going in another, waits for a person
 * to approve, then mails. The reminder's hour passes before the person answers.
 */
const leave = program(
  "from '/std/log' import * as log",
  runtimeImport,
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

export const lines = { reminding: 11, asking: 15, approved: 18, mailing: 19, starting: 24 };
export const [main, asker] = ['start:main', 'context:leave'];
/** The job `leave` delegates first, the approval: its live code makes the call. */
export const approving = streamOf({ job: { context: 'leave', number: 0, attempt: 0 } });
/** The calls, in the order asked: the approval, then the mail. */
const mailed = 2;

/** A session over the program, closed as its test ends. */
function walkedTest(): ReturnType<typeof sessionTest> {
  const test = sessionTest(buildOf(leave, [mailHost()]));
  whenTestDone(test.close);
  return test;
}

/** The run to its end: the reminder's hour passed, then the person approved. */
export async function ran() {
  const walked = walkedTest();
  const { startMain, leftToPerson, until, done, ended } = walked;
  await startMain();
  await leftToPerson(1);
  await until(
    'the reminder to await its hour',
    (viewed) => timersOf(viewed, 'atOnce').length === 1,
  );
  await done({ kind: 'clock', move: { by: hour } });
  await until('the reminder to return', ({ logs }) =>
    logs.some(({ text }) => text === 'reminding'),
  );
  await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '2' } });
  return placesOf(walked, await ended());
}

/**
 * The run still going, a call open then answered since: the person approved, and the mail, left
 * to them too, waits.
 */
export async function ranOn() {
  const walked = walkedTest();
  const { startMain, leftToPerson, done, until, view } = walked;
  await startMain();
  await leftToPerson(1);
  // Told once the run goes: a start begins its stand-ins clean.
  await (panelSessionOf(view, 'mail', 'outbox') as PanelSession<MailState>).send({
    kind: 'hold',
    next: true,
  });
  await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '2' } });
  await leftToPerson(mailed);
  // Its job told answered too: where it awaited is then a place of the past, never the present.
  const answered = await until('the approval to be told answered', ({ moments }) =>
    moments.some(({ stream, what }) => stream === approving && what.kind === 'answered'),
  );
  return placesOf(walked, answered);
}

/** The places of a run told so far, and how to look at one. */
function placesOf(
  { view, done }: ReturnType<typeof sessionTest>,
  { moments, run }: Pick<ReturnType<typeof view.get>, 'moments' | 'run'>,
) {
  const of = (stream: string) => moments.filter((moment) => moment.stream === stream);
  const reminder =
    moments.find(({ stream }) => stream.startsWith('context:') && stream !== asker)?.stream ?? '';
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
