/**
 * A session a test drives as a page does: over the in-process transport, read through the one
 * projection (page/view.ts), on a runner in the test's thread unless it gives another. The test
 * waits for what it expects to stand (`until`), never for a time to pass.
 */

import type { BuildMade } from '../build/program-builds.ts';
import { sessionTransport } from '../page/session-transport.ts';
import { type Viewed, viewOf } from '../page/view.ts';
import type { Answered, CommandKind, CommandOf, Commands } from '../protocol/page-commands.ts';
import type { Standing } from '../protocol/page-events.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { contextOf } from '../protocol/ran-by.ts';
import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import { pairedRunner } from '../runner/paired-runner.test-kit.ts';
import { stood } from '../testing/stood.ts';
import { Session, type SessionSeams } from './session.ts';

/** The real time a test's session starts at, in milliseconds: any, and never the machine's. */
export const startedAt = 1_000_000;

let sessions = 0;

/** The streams that saved, a save each, in the order they did. */
export const savedBy = ({ moments }: Pick<Viewed, 'moments'>): readonly string[] =>
  moments.filter(({ what }) => what.kind === 'saved').map(({ stream }) => stream);

/** The name of what a start began, a start's or a context's. */
export const nameOf = (ran: RanBy): string => ('start' in ran ? ran.start : (contextOf(ran) ?? ''));

/** What a test's session is made with, beside its seams. */
export interface SessionTested {
  /** How long each wait of the test lasts before it fails, in milliseconds (testing/stood.ts). */
  readonly patience?: number;
}

/** What a wait that failed says the view held. */
const heldOf = ({ run, calls, starts, contexts }: Viewed): string =>
  JSON.stringify({
    run,
    calls: [...calls.values()],
    starts: [...starts.values()],
    contexts: [...contexts.values()],
  });

/** A session holding `build`, if one is given, with what drives and reads it. */
export function sessionTest(
  build?: BuildMade,
  seams: Partial<SessionSeams> & { readonly runners?: () => RunnerHandle } = {},
  { patience }: SessionTested = {},
) {
  sessions += 1;
  const session = new Session({
    id: `session-${sessions}`,
    runners: pairedRunner,
    every: () => () => undefined,
    realNow: () => startedAt,
    lingers: 0,
    answersWithin: 0,
    ...seams,
  });
  const view = viewOf(sessionTransport(session));
  /** The build being made of those a test gave, until it stands: a command waits for it. */
  let making: Promise<unknown> | undefined;
  /** Gives the session `made`, as a shell does; settles once its pages are told. */
  const builds = async (made: BuildMade): Promise<void> => {
    const one = session.building(() => made);
    making = one;
    await one;
    if (making === one) {
      making = undefined;
    }
  };
  if (build !== undefined) {
    builds(build);
  }
  const send: typeof view.send = (command) =>
    making === undefined ? view.send(command) : making.then(() => view.send(command));
  /** Resolves with the view once `stands` holds of it; fails saying what it waited for. */
  const until = (what: string, stands: (viewed: Viewed) => boolean): Promise<Viewed> =>
    stood(view, what, stands, { held: heldOf, ...(patience !== undefined && { patience }) });
  /** Sends `command`; its result, or a failure saying how it was refused. */
  const done = async <Kind extends CommandKind>(
    command: CommandOf<Kind>,
  ): Promise<Commands[Kind]['result']> => {
    const answer: Answered<Kind> = await send(command);
    if (answer.kind !== 'done') {
      throw new Error(`'${command.kind}' was ${answer.kind}: ${'why' in answer ? answer.why : ''}`);
    }
    return answer.result;
  };
  /** Starts the build's `main`. */
  const startMain = async () => {
    await making;
    const main = view.get().build?.taken?.main ?? '';
    return done({ kind: 'start', function: main, arguments: '[]' });
  };
  return {
    session,
    view,
    builds,
    send,
    done,
    startMain,
    until,
    /** The view once the run ended. */
    ended: () => until('the run to end', ({ run }) => run?.life === 'ended'),
    /** The view once the call `call` stands as `state`. */
    callIs: (call: number, state: 'open' | 'held' | 'done' | 'withdrawn') =>
      until(`call ${call} to be ${state}`, ({ calls }) => calls.get(call)?.state === state),
    /** The view once the call `call` is left for the person to answer. */
    leftToPerson: (call: number) =>
      until(
        `call ${call} to be left for the person`,
        ({ calls }) => calls.get(call)?.toAnswer === true,
      ),
    /** The view once the start `name` stands as `state`. */
    startIs: (name: string, state: Standing['state']) =>
      until(`the start ${name} to be ${state}`, ({ starts }) => starts.get(name)?.state === state),
    /** The view once the context `name` stands as `state`. */
    contextIs: (name: string, state: Standing['state']) =>
      until(
        `the context ${name} to be ${state}`,
        ({ contexts }) => contexts.get(name)?.state === state,
      ),
    close: () => {
      view.close();
      session.close();
    },
  };
}
