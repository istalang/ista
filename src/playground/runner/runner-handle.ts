/**
 * A runner as its session holds it, over whatever runs it: a worker thread, a web worker, a pair
 * in a test's thread. What a killed runner may still say has its one home here: nothing. Once
 * killed it is sent nothing and nothing of it is heard, a failure included, since ending it is
 * what its place does to stop an endless loop, and a place may fail as it ends.
 */

import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Ask } from '../protocol/runner/runner-turns.ts';

/** Where a runner runs, as its handle reaches it. */
export interface RunnerPlace {
  readonly post: (ask: Ask) => void;
  readonly onTold: (heard: (told: Told) => void) => void;
  /** The place itself failed: its module did not load, it threw outside any turn, or it ended. */
  readonly onFailed?: (failed: (message: string) => void) => void;
  /** Ends the place, with all it was doing. */
  readonly end: () => void;
}

/** The handle of the runner at `place`. */
export function runnerAt(place: RunnerPlace): RunnerHandle {
  let isKilled = false;
  return {
    send: (ask) => {
      if (!isKilled) {
        place.post(ask);
      }
    },
    receive: (heard) => {
      const whileAlive = (told: Told) => {
        if (!isKilled) {
          heard(told);
        }
      };
      place.onTold(whileAlive);
      place.onFailed?.((message) => whileAlive({ kind: 'failed', message }));
    },
    kill: () => {
      isKilled = true;
      place.end();
    },
  };
}
