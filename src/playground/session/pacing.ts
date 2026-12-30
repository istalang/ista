/**
 * Execution control (docs/arch/playground.md, Pacing): the clock, and what passes when. Every
 * answer and every timer reaches the program through the session, so the session paces it, in two
 * states for the whole program.
 *
 * - **Playing:** answers pass as they come, and timers already due. When nothing else can happen
 *   and nothing waits for the person (an open call, which its module or the person may still
 *   answer, or a stand-in saying so), the clock jumps to the next timer, after staying a moment
 *   where it is (`lingers`): a person reads where it goes before it is there, and a run of timers
 *   alone is not over as it starts. Only this jump waits; an answer, a due timer and a move by
 *   hand pass at once.
 * - **Paused:** nothing passes. One step lets exactly one through: the held answers first, in the
 *   order given, then the earliest timer, which is one run's timers of one instant together
 *   (apart, a `select` could decide as no real run would), the clock moved to it if it is ahead.
 * - **Moved by hand,** never back: the timers passed fire in order while playing, the clock at
 *   each in turn, and are held, due, when paused. A timer let through late fires at the present.
 *   While a module answers a call by itself the clock stays on its way, as the program may set an
 *   earlier timer once answered; a call that waits for the person doesn't keep it, since they
 *   moved the clock with it open. A module that never answers keeps the clock where it is.
 * - **Only a timer something awaits counts:** a run keeps a timer its code holds, a `select`'s
 *   that lost among them, and letting that one through would be a step spent on nothing.
 * - **Each run's next timer is all that is known:** the runtime tells the earliest instant each
 *   run waits for, so a later timer of the same run shows once the earlier one fired.
 * - **Only when the runner is quiet:** one thing at a time, each once nothing is ready, so the
 *   order a person saw is the order the program takes.
 * - The clock is the session's alone: it moves by a jump, a step or by hand, and a clean start
 *   sets it to the real time.
 */

import type { Commands } from '../protocol/page-commands.ts';
import type { EventBody, EventOf } from '../protocol/page-events.ts';
import { sameRan, type TimerNamed } from '../protocol/ran-by.ts';
import type { Calls } from './run/calls.ts';
import type { RunnerLink, Watching } from './runner-link.ts';

type Next = EventOf<'next'>['step'];

interface PacingSeams {
  readonly emit: (event: EventBody) => void;
  /** The calls of the run being paced. */
  readonly calls: () => Calls;
  /** The runner of the run being paced; none while no run lives. */
  readonly link: () => RunnerLink | undefined;
  /** Whether a stand-in says something of its own waits for the person. */
  readonly needsPerson: () => boolean;
  /** Whether a module is answering a call by itself, so the program goes on with no one's doing. */
  readonly anyAnswering: () => boolean;
  /** Whether something of `timer`'s run awaits a timer due by then. */
  readonly isAwaited: (timer: TimerNamed) => boolean;
  /** `timer` was let through. */
  readonly fired: (timer: TimerNamed) => void;
  readonly watching: PaceWatching;
  /** Where and when `timer` was made, where the run's record told. */
  readonly timerSet: (timer: TimerNamed) => TimerTold['set'];
}

type TimerTold = EventOf<'timer'>['timers'][number];

/** How a session's pace is watched: what of its session's seams the pace reads. */
export interface PaceWatching extends Pick<Watching, 'every'> {
  /**
   * How long playing stays before the clock jumps to a timer ahead, in milliseconds: about a
   * second unless said, and 0, which jumps at once, where nobody watches.
   */
  readonly lingers?: number;
}

/** How long playing stays before a jump of the clock, where its session says nothing else. */
const lingersUnlessSaid = 900;

export class Pacing {
  readonly #seams: PacingSeams;
  /** Paused with a step asked while the program ran, still to be taken, is `stepping`. */
  #pace: 'playing' | 'paused' | 'stepping' = 'playing';
  #now = 0;
  /** Where the last clean start set the clock. */
  #started = 0;
  /** Where the clock is being moved to by hand, while playing. */
  #target: number | undefined;
  /** The timers waiting, in firing order, as the runner last told them. */
  #timers: readonly TimerNamed[] = [];
  /** The jump playing is about to make: waited for, then due once it stayed long enough. */
  #jump: { readonly due: true } | { readonly due: false; readonly callOff: () => void } | undefined;

  constructor(seams: PacingSeams) {
    this.#seams = seams;
  }

  get paused(): boolean {
    return this.#pace !== 'playing';
  }

  get now(): number {
    return this.#now;
  }

  /** A clean start: the clock at `now`, nothing in hand; the pace is kept. */
  restart(now: number): void {
    this.#now = now;
    this.#started = now;
    this.#target = undefined;
    this.#timers = [];
    this.#stay();
    this.#pace = this.paused ? 'paused' : 'playing';
    this.#tellClock();
  }

  /** Takes the timers the runner tells of while it is quiet: they stand until it is quiet again. */
  #heardTimers(): void {
    const quiet = this.#seams.link()?.quiet;
    if (quiet !== undefined) {
      this.#timers = quiet.timers.filter((timer) => this.#seams.isAwaited(timer));
    }
  }

  /** What one step would let through. */
  #next(): Next {
    const [call] = this.#seams.calls().held;
    if (call !== undefined) {
      return { kind: 'answer', call };
    }
    const [timer] = this.#timers;
    return timer === undefined ? undefined : { kind: 'timer', timer };
  }

  /** Tells what stands: the next step, the answers held, and the timers with which are due. */
  tell(): void {
    const { emit, calls, timerSet } = this.#seams;
    emit({ kind: 'next', step: this.#next(), held: [...calls().held] });
    emit({
      kind: 'timer',
      timers: this.#timers.map((timer): TimerTold => {
        const set = timerSet(timer);
        return { ...timer, due: timer.at <= this.#now, ...(set === undefined ? {} : { set }) };
      }),
    });
  }

  /** Nothing refuses a pace: `undefined`, as a step that went through says it. */
  play(): undefined {
    this.#pace = 'playing';
    this.pace();
  }

  pause(): undefined {
    this.#pace = 'paused';
    this.#target = undefined;
    this.#stay();
  }

  /** The session is closed: nothing more is paced, and the jump waited for is called off. */
  close(): void {
    this.#stay();
  }

  /** Calls off the jump playing was about to make. */
  #stay(): void {
    if (this.#jump?.due === false) {
      this.#jump.callOff();
    }
    this.#jump = undefined;
  }

  /**
   * Whether playing may jump the clock now: once it stayed `lingers` where it is, the jump
   * still being what is next. Asked each time the jump is next; the first asking starts the wait.
   */
  #lingered(): boolean {
    const { lingers = lingersUnlessSaid, every } = this.#seams.watching;
    if (lingers === 0 || this.#jump?.due === true) {
      this.#jump = undefined;
      return true;
    }
    if (this.#jump === undefined) {
      const callOff = every(lingers, () => {
        callOff();
        this.#jump = { due: true };
        this.pace();
      });
      this.#jump = { due: false, callOff };
    }
    return false;
  }

  /**
   * Lets exactly one through, pausing first; why not, where nothing can be. While the program
   * still runs, what is next isn't known: the step is owed, and taken once the runner is quiet.
   */
  step(): string | undefined {
    this.pause();
    this.#heardTimers();
    const link = this.#seams.link();
    if (link === undefined) {
      return 'No run lives.';
    }
    if (link.quiet === undefined) {
      this.#pace = 'stepping';
      return undefined;
    }
    const next = this.#next();
    if (next === undefined) {
      return 'Nothing is held or waiting on a timer.';
    }
    this.#let(next);
    return undefined;
  }

  /** Moves the clock by hand as `move` says: by a span, to a time, or to a timer's instant. */
  move(move: Commands['clock']['command']['move']): string | undefined {
    if ('timer' in move) {
      return this.#moveTo(move.timer.at);
    }
    return this.#moveTo('to' in move ? move.to : this.#now + move.by);
  }

  /** Moves the clock to `at`; why not, where it is refused. */
  #moveTo(at: number): string | undefined {
    if (!(at >= this.#now)) {
      return 'The clock never goes back.';
    }
    if (this.paused || this.#seams.link() === undefined) {
      this.#arrive(at);
      this.tell();
    } else {
      this.#target = Math.max(at, this.#target ?? at);
      this.pace();
    }
    return undefined;
  }

  /** Lets through what the pace lets, if the runner is quiet. Called whenever anything changed. */
  pace(): void {
    this.#heardTimers();
    this.tell();
    const jumps = this.#seams.link()?.quiet !== undefined && this.#paced();
    if (!jumps) {
      this.#stay();
    }
  }

  /** Lets through what the pace lets of a quiet runner; whether a jump of the clock is what is next. */
  #paced(): boolean {
    const next = this.#next();
    if (this.paused) {
      const isOwed = this.#pace === 'stepping';
      this.#pace = 'paused';
      if (isOwed && next !== undefined) {
        this.#let(next);
      }
      return false;
    }
    if (next?.kind === 'answer' || (next !== undefined && next.timer.at <= this.#now)) {
      this.#let(next);
    } else if (this.#target !== undefined) {
      this.#moving(next?.timer, this.#target);
    } else if (next !== undefined && !(this.#seams.calls().anyOpen || this.#seams.needsPerson())) {
      if (this.#lingered()) {
        this.#let(next);
      }
      return true;
    }
    return false;
  }

  #let(next: Exclude<Next, undefined>): void {
    const link = this.#seams.link();
    if (link === undefined) {
      return;
    }
    if (next.kind === 'answer') {
      const answer = this.#seams.calls().take();
      if (answer !== undefined) {
        link.turn({ kind: 'settle', ...answer });
      }
    } else {
      const { timer } = next;
      if (timer.at > this.#now) {
        this.#now = timer.at;
        this.#tellClock();
      }
      link.turn({ kind: 'fire', timer, now: this.#now });
      this.#seams.fired(timer);
      this.#timers = this.#timers.filter(
        (each) => !(sameRan(each.of, timer.of) && each.at === timer.at),
      );
    }
    this.tell();
  }

  /**
   * Takes the clock on its way to `target`, where it is moved by hand: to `timer`, the next, or
   * there, every timer before it having fired. It stays while a module's answer may set another.
   */
  #moving(timer: TimerNamed | undefined, target: number): void {
    if (this.#seams.anyAnswering()) {
      return;
    }
    if (timer !== undefined && timer.at <= target) {
      this.#let({ kind: 'timer', timer });
      return;
    }
    this.#target = undefined;
    this.#arrive(target);
    this.tell();
  }

  #arrive(at: number): void {
    this.#now = at;
    this.#tellClock();
    this.#seams.link()?.turn({ kind: 'time', now: at });
  }

  #tellClock(): void {
    this.#seams.emit({ kind: 'clock', now: this.#now, started: this.#started });
  }
}
