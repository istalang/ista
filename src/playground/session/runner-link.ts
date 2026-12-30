/**
 * A session's hold on one runner: its turns numbered, what the runner last said of being quiet
 * kept only while it is still true, and whether its thread answers at all.
 *
 * - **`quiet` is true of the last turn sent or of nothing:** one told before a later turn reached
 *   the runner says nothing of now, so it is dropped as the turn is sent, and one naming an
 *   earlier turn is not kept.
 * - **Busy is a ping unanswered**: the runner's thread answers a ping at once
 *   whatever the program waits for, so only a thread that doesn't return to its loop, an endless
 *   loop of the program's or a long synchronous call of a module's, leaves one unanswered. Silence
 *   alone says nothing: an idle runner is silent too.
 * - A killed runner is heard no more, whatever was on its way.
 */

import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Turn } from '../protocol/runner/runner-turns.ts';

type Quiet = Extract<Told, { kind: 'quiet' }>;
type CommandAnswer = Extract<Told, { kind: 'commanded' }>['answer'];

/** How a link watches its runner's thread. */
export interface Watching {
  /** Calls `tick` every `milliseconds`; what stops it. */
  readonly every: (milliseconds: number, tick: () => void) => () => void;
  /** Real time, in milliseconds since the Unix epoch. */
  readonly realNow: () => number;
}

/** How often a runner is pinged, and how long one unanswered means busy, in milliseconds. */
const pingEvery = 250;
const busyAfter = 1500;

export class RunnerLink {
  readonly #runner: RunnerHandle;
  readonly #commands = new Map<number, (answer: CommandAnswer) => void>();
  readonly #stopWatching: () => void;
  #sent = 0;
  #commandsSent = 0;
  #quiet: Quiet | undefined;
  #pinged: number | undefined;
  #busySince: number | undefined;
  #hold: 'held' | 'killed' = 'held';

  /** Holds `runner`, `heard` told what it tells and `busyChanged` when it starts or stops answering. */
  constructor(
    runner: RunnerHandle,
    { every, realNow }: Watching,
    heard: (told: Told) => void,
    busyChanged: () => void,
  ) {
    this.#runner = runner;
    runner.receive((told) => {
      if (this.#hold === 'held') {
        this.#heard(told, heard, busyChanged);
      }
    });
    this.#stopWatching = every(pingEvery, () => {
      const now = realNow();
      if (this.#pinged === undefined) {
        this.#pinged = now;
        runner.send({ kind: 'ping' });
      } else if (this.#busySince === undefined && now - this.#pinged >= busyAfter) {
        this.#busySince = this.#pinged;
        busyChanged();
      }
    });
  }

  /** What the runner said of being quiet, while nothing was asked of it since. */
  get quiet(): Quiet | undefined {
    return this.#quiet;
  }

  /** Since when the runner's thread has not answered; undefined while it does. */
  get busySince(): number | undefined {
    return this.#busySince;
  }

  /** Whether a command sent to a stand-in is still unanswered. */
  get isCommanding(): boolean {
    return this.#commands.size > 0;
  }

  /** Asks the turn `turn` of the runner. */
  turn(turn: Turn): void {
    this.#sent += 1;
    this.#quiet = undefined;
    this.#runner.send({ ...turn, n: this.#sent });
  }

  /** Sends `command` to the stand-in `standIn`; how its handler answered. */
  command(standIn: string, command: unknown): Promise<CommandAnswer> {
    this.#commandsSent += 1;
    const id = this.#commandsSent;
    return new Promise((resolve) => {
      this.#commands.set(id, resolve);
      this.#runner.send({ kind: 'command', id, standIn, command });
    });
  }

  /** Kills the runner: every command still unanswered is answered as lost. */
  kill(): void {
    this.#hold = 'killed';
    this.#stopWatching();
    this.#runner.kill();
    for (const answer of this.#commands.values()) {
      answer({ kind: 'threw', message: 'The run ended first.' });
    }
    this.#commands.clear();
  }

  #heard(told: Told, heard: (told: Told) => void, busyChanged: () => void): void {
    if (told.kind === 'pong') {
      this.#pinged = undefined;
      if (this.#busySince !== undefined) {
        this.#busySince = undefined;
        busyChanged();
      }
      return;
    }
    if (told.kind === 'commanded') {
      this.#commands.get(told.id)?.(told.answer);
      this.#commands.delete(told.id);
      return;
    }
    if (told.kind === 'quiet') {
      if (told.after !== this.#sent) {
        return;
      }
      this.#quiet = told;
    }
    heard(told);
  }
}
