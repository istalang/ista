/**
 * What carries a session's asks and its runner's answers (runner-turns.ts, runner-told.ts): a
 * worker thread's port, a web worker's, or a pair in one thread for a test. The runner sees the
 * same channel from the other side, so one type serves both, by what each sends and hears.
 */

import type { Told } from './runner-told.ts';
import type { Ask } from './runner-turns.ts';

/** One side of a channel: what it sends, and what it hears. */
export interface Channel<Sent, Heard> {
  readonly send: (message: Sent) => void;
  readonly receive: (heard: (message: Heard) => void) => void;
}

/** A runner as its session holds it: killing it is the one stop there is. */
export interface RunnerHandle extends Channel<Ask, Told> {
  readonly kill: () => void;
}
