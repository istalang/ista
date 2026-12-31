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
 * - **Everything asked of a runner is settled as it is killed:** its commands, and its loading
 *   (`loaded`), which a start may be waiting on. That it is heard no more, whatever was on its
 *   way, is its handle's (runner/runner-handle.ts).
 */

import { Pending } from '../../foundation/structures/collections/pending.ts';
import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Turn } from '../protocol/runner/runner-turns.ts';

/** What a link passes on: all but what answers its own asks. */
export type ToldToSession = Exclude<Told, { kind: 'pong' | 'commanded' }>;

type Quiet = Extract<Told, { kind: 'quiet' }>;
type CommandAnswer = Extract<Told, { kind: 'commanded' }>['answer'];

/** How a link watches its runner's thread. */
export interface Watching {
  /** Calls `tick` every `milliseconds`; what stops it. */
  readonly every: (milliseconds: number, tick: () => void) => () => void;
  /** Real time, in milliseconds since the Unix epoch. */
  readonly realNow: () => number;
}

/**
 * The machine's time, and its timers: how a link watches where it really runs. One home for every
 * shell (`ista dev`'s process, a page's worker) and a test of a real thread.
 */
export const realTime: Watching = {
  every: (milliseconds, tick) => {
    const ticking = setInterval(tick, milliseconds);
    return () => clearInterval(ticking);
  },
  realNow: () => Date.now(),
};

/** How often a runner is pinged, and how long one unanswered means busy, in milliseconds. */
const pingEvery = 250;
const busyAfter = 1500;

export class RunnerLink {
  readonly #runner: RunnerHandle;
  readonly #commands = new Pending<number, CommandAnswer>();
  readonly #stopWatching: () => void;
  #sent = 0;
  #commandsSent = 0;
  #quiet: Quiet | undefined;
  #pinged: number | undefined;
  #busySince: number | undefined;
  readonly #loaded = Promise.withResolvers<void>();

  /** Holds `runner`, `heard` told what it tells and `busyChanged` when it starts or stops answering. */
  constructor(
    runner: RunnerHandle,
    { every, realNow }: Watching,
    heard: (told: ToldToSession) => void,
    busyChanged: () => void,
  ) {
    this.#runner = runner;
    runner.receive((told) => this.#heard(told, heard, busyChanged));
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

  /** Settles once the runner told what it loaded, or was killed first. */
  get loaded(): Promise<void> {
    return this.#loaded.promise;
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
    return this.#commands.isAny;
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
    return this.#commands.answerTo(id, () =>
      this.#runner.send({ kind: 'command', id, standIn, command }),
    );
  }

  /** Kills the runner: every command still unanswered is answered as lost, and it loads no more. */
  kill(): void {
    this.#stopWatching();
    this.#runner.kill();
    this.#commands.settleAll({ kind: 'threw', message: 'The run ended first.' });
    this.#loaded.resolve();
  }

  #heard(told: Told, heard: (told: ToldToSession) => void, busyChanged: () => void): void {
    if (told.kind === 'pong') {
      this.#pinged = undefined;
      if (this.#busySince !== undefined) {
        this.#busySince = undefined;
        busyChanged();
      }
      return;
    }
    if (told.kind === 'commanded') {
      this.#commands.settle(told.id, told.answer);
      return;
    }
    if (told.kind === 'quiet') {
      if (told.after !== this.#sent) {
        return;
      }
      this.#quiet = told;
    }
    heard(told);
    if (told.kind === 'loaded') {
      this.#loaded.resolve();
    }
  }
}
