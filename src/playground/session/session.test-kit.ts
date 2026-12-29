/**
 * A session a test drives as a page does: over the in-process transport, read through the one
 * projection (page/view.ts), on a runner in the test's thread unless it gives another. The test
 * waits for what it expects to stand (`until`), never for a time to pass.
 */

import { sessionTransport } from '../page/session-transport.ts';
import { type Viewed, viewOf } from '../page/view.ts';
import type { Answered, CommandKind, Commands } from '../protocol/page-commands.ts';
import type { RunnerHandle } from '../protocol/runner-channel.ts';
import { pairedRunner } from '../runner/paired-runner.test-kit.ts';
import type { BuildMade } from './builds.ts';
import { Session, type SessionSeams } from './session.ts';

/** The real time a test's session starts at, in milliseconds: any, and never the machine's. */
export const startedAt = 1_000_000;

let sessions = 0;

/** How long a test waits for what it expects before it fails, in milliseconds. */
const patience = 10_000;

/** A session holding `build`, if one is given, with what drives and reads it. */
export function sessionTest(
  build?: BuildMade,
  seams: Partial<SessionSeams> & { readonly runners?: () => RunnerHandle } = {},
) {
  sessions += 1;
  const session = new Session({
    id: `session-${sessions}`,
    runners: pairedRunner,
    every: () => () => undefined,
    realNow: () => startedAt,
    ...seams,
  });
  const view = viewOf(sessionTransport(session));
  if (build !== undefined) {
    session.made(build);
  }
  /** Resolves with the view once `stands` holds of it; fails saying what it waited for. */
  const until = (what: string, stands: (viewed: Viewed) => boolean): Promise<Viewed> =>
    new Promise((resolve, reject) => {
      const check = () => {
        if (!stands(view.get())) {
          return false;
        }
        clearTimeout(timer);
        stop();
        resolve(view.get());
        return true;
      };
      const timer = setTimeout(() => {
        stop();
        const { run, calls, contexts } = view.get();
        const held = JSON.stringify({
          run,
          calls: [...calls.values()],
          contexts: [...contexts.values()],
        });
        reject(new Error(`Waited for ${what}, which never stood. Held: ${held}`));
      }, patience);
      const stop = view.subscribe(check);
      check();
    });
  /** Sends `command`; its result, or a failure saying how it was refused. */
  const done = async <Kind extends CommandKind>(
    command: { readonly kind: Kind } & Commands[Kind]['command'],
  ): Promise<Commands[Kind]['result']> => {
    const answer: Answered<Kind> = await view.send(command);
    if (answer.kind !== 'done') {
      throw new Error(`'${command.kind}' was ${answer.kind}: ${'why' in answer ? answer.why : ''}`);
    }
    return answer.result;
  };
  /** Starts the build's `main`. */
  const startMain = () => {
    const main = view.get().build?.taken?.main ?? '';
    return done({ kind: 'start', function: main, arguments: '[]' });
  };
  return {
    session,
    view,
    send: view.send,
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
    /** The view once the start or context `name` stands as `state`. */
    contextIs: (name: string, state: 'running' | 'waiting' | 'finished' | 'failed') =>
      until(`${name} to be ${state}`, ({ contexts }) => contexts.get(name)?.state === state),
    close: () => {
      view.close();
      session.close();
    },
  };
}
