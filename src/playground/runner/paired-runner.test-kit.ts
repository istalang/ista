/**
 * A runner in the test's own thread: the runner itself (runner.ts) on a channel whose two ends are
 * a pair, each message a copy handed over in a task of its own, as a thread's port does. A test of
 * the session so runs with no thread to start or await; killing one only cuts the pair, since a
 * thread is what stops an endless loop (thread-runner.ts, whose tests kill one).
 */

import type { ModuleImport } from '../../runtime/host/boundary/module-import.ts';
import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Ask } from '../protocol/runner/runner-turns.ts';
import { runner } from './runner.ts';
import { runnerAt } from './runner-handle.ts';

/** A new runner in this thread, importing its modules through `imported` where one is given. */
export function pairedRunner(imported?: ModuleImport): RunnerHandle {
  let isCut = false;
  let toRunner: ((ask: Ask) => void) | undefined;
  let toSession: ((told: Told) => void) | undefined;
  const handed = <Message>(
    message: Message,
    to: () => ((message: Message) => void) | undefined,
  ) => {
    const copy = structuredClone(message);
    setImmediate(() => {
      // What was on its way as the pair was cut never arrives, as with a thread ended.
      if (!isCut) {
        to()?.(copy);
      }
    });
  };
  runner(
    {
      send: (told) => handed(told, () => toSession),
      receive: (heard) => {
        toRunner = heard;
      },
    },
    imported,
  );
  return runnerAt({
    post: (ask) => handed(ask, () => toRunner),
    onTold: (heard) => {
      toSession = heard;
    },
    end: () => {
      isCut = true;
    },
  });
}
