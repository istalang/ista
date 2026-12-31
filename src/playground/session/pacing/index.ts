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
 * - **Stepping** (`stepUntil`), the program plays until what the step is for came to be, then is
 *   paused again: held answers and due timers pass, and the clock goes to the next timer at once.
 *   What a module may be answering is stayed for, as a move by hand does. A step is the person's
 *   own act, so an answer some other context waits for doesn't hold it back; it ends where what
 *   it steps waits for the person (`hangs`), where nothing is left to let through, or as
 *   the person does something else to the pace meanwhile, a pause among it.
 * - **Moved by hand,** never back: the timers passed fire in order while playing, the clock at
 *   each in turn, and are held, due, when paused. A timer let through late fires at the present.
 *   A module's answer takes real time and none of the clock's, and the program may set an earlier
 *   timer once it has it, so the clock on its way stays a moment for each call a module may be
 *   answering (`answersWithin`). Only a moment: a call may never be answered, and the timer
 *   ahead be its deadline. A call that waits for the person gets none, as they moved the clock
 *   with it open. No event tells where the clock is on its way to, since a stay is a second at
 *   most for each call.
 * - **The timers that wait are read off what stands awaited** (../../history/waits-stood.ts), the
 *   one rule of them: every timer something awaits, by its own name, and one nothing awaits is
 *   none. What fires is an instant, the earliest: every timer of that run due by then together.
 * - **A stand-in's own plumbing is no stop** (a call it described as quiet, a connection opened):
 *   it is no line of the program's, so its answer passes by itself, paused or not, and no step
 *   is told or spent at it. Not where the run stands at a breakpoint, where nothing passes until
 *   the person has it go on: it passes then, with whatever they went on by.
 * - **Only when the runner is quiet:** one thing at a time, each once nothing is ready, so the
 *   order a person saw is the order the program takes.
 * - The clock is the session's alone: it moves by a jump, a step or by hand, and a clean start
 *   sets it to the real time.
 */

import { timersWaiting } from '../../history/waits-stood.ts';
import type { Commands, Place, Stepped } from '../../protocol/page-commands.ts';
import type { EventBody, EventOf } from '../../protocol/page-events.ts';
import { sameRan, type TimerNamed, type TimerWaiting } from '../../protocol/ran-by.ts';
import type { Hits } from '../breakpoints/hits.ts';
import type { RunKept } from '../run/run-kept.ts';
import type { RunnerLink } from '../runner-link.ts';
import { type Next, nextStep, passesAt } from './next-step.ts';
import { answersWithinUnlessSaid, lingersUnlessSaid, type PaceWatching } from './pace-watching.ts';
import { Stays } from './stays.ts';

interface PacingSeams {
  readonly emit: (event: EventBody) => void;
  /** What is kept of the run being paced. */
  readonly kept: () => RunKept;
  /** The breakpoints it came to. */
  readonly hits: () => Hits;
  /** The runner of the run being paced; none while no run lives. */
  readonly link: () => RunnerLink | undefined;
  /** The pace changed with no command of a page's: a step plays the run, and pauses it. */
  readonly paceChanged: () => void;
  readonly watching: PaceWatching;
}

/** What a step is run for. */
interface Step {
  /** Whether it is there, asked each time the runner is quiet. */
  readonly isThere: () => boolean;
  /** Whether it can come there by nothing but the person's doing. */
  readonly hangs: () => boolean;
  /**
   * Its end, said as it ends: where it stands is the step's to say, a breakpoint among it, and
   * nothing passes between its end and that (awaited, the pace would go on first).
   */
  readonly ends: (end: StepEnd) => void;
}

type Hit = Omit<EventOf<'hit'>, 'kind'>;

/** Where a run stands at a breakpoint, or that it stands at none, with what the stop cut. */
type Stood = Pick<Hit, 'place' | 'cutMove'> & Partial<Pick<Hit, 'hits'>>;

const nowhere: Stood = { place: undefined, cutMove: undefined };
const noHit: Hit = { ...nowhere, hits: 0, missed: false };

/** How a step came to its end: there, or short of it. */
export type StepEnd = 'there' | NonNullable<Stepped['short']>;

export class Pacing {
  readonly #seams: PacingSeams;
  /**
   * Paused with a step asked while the program ran, still to be taken, is `stepping`; paused by a
   * breakpoint, nobody else, is `stopped`.
   */
  #pace: 'playing' | 'paused' | 'stepping' | 'stopped' = 'playing';
  /** The breakpoint the run stands at, until anything passes; and how many it stood at. */
  #hit: Hit = noHit;
  #now = 0;
  /** Where the last clean start set the clock. */
  #started = 0;
  /** Where a person last moved the clock to since the last clean start; none unmoved. */
  #setTo: number | undefined;
  /** Where the clock is being moved to by hand, while playing. */
  #target: number | undefined;
  /** The timers waiting, in firing order, as they stood when the runner last went quiet. */
  #timers: readonly TimerWaiting[] = [];
  /** The stay before the jump playing is about to make. */
  readonly #jump: Stays<'jump'>;
  /** The stays of the clock on its way, each for a call a module may be answering. */
  readonly #answers: Stays<number>;
  /** The step being run, and who waits for its end. */
  #stepping: Step | undefined;

  constructor(seams: PacingSeams) {
    this.#seams = seams;
    this.#jump = new Stays(seams.watching.every);
    this.#answers = new Stays(seams.watching.every);
  }

  /** What is kept of the run being paced. */
  get kept(): RunKept {
    return this.#seams.kept();
  }

  /** The breakpoints the run being paced came to. */
  get hits(): Hits {
    return this.#seams.hits();
  }

  get paused(): boolean {
    return this.#pace !== 'playing';
  }

  get now(): number {
    return this.#now;
  }

  /** A clean start: the clock at `now`, nothing in hand; the pace is kept. */
  restart(now: number): void {
    this.#setTo = undefined;
    this.#now = now;
    this.#started = now;
    this.#target = undefined;
    this.#timers = [];
    this.close();
    // What a breakpoint stopped, nobody paused: the next run plays.
    const wasStopped = this.#pace === 'stopped';
    this.#pace = this.paused && !wasStopped ? 'paused' : 'playing';
    this.#hit = { ...noHit, hits: this.#hit.hits };
    if (wasStopped) {
      this.#seams.paceChanged();
    }
    this.#tellClock();
  }

  /**
   * The first start of a clean state comes, at the real time `now`: the run begins then, not as
   * the state became clean, which a page may have left standing for hours. A clock a person set
   * meanwhile is the person's, and stays.
   */
  begins(now: number): void {
    if (this.#setTo === undefined && now > this.#now) {
      this.#started = now;
      this.#arrive(now);
    }
  }

  /** Takes the timers that wait while the runner is quiet: they stand until it is quiet again. */
  #heardTimers(): void {
    if (this.#seams.link()?.quiet !== undefined) {
      this.#timers = timersWaiting(this.kept.standing.awaiting);
    }
  }

  /** What one step would let through. */
  #next(): Next {
    return nextStep(this.kept.calls.held, this.#timers);
  }

  /** Tells what stands: the next step, and the answers held. The timers are the page's to read off the waits. */
  tell(): void {
    const { emit } = this.#seams;
    emit({ kind: 'next', step: this.#next(), held: [...this.kept.calls.held] });
  }

  /**
   * Plays on from `from`, a place looked at: to the next breakpoint what already ran came to after
   * it, where there is one, nothing run. Nothing refuses a pace: `undefined`, as a step that went
   * through says it.
   */
  play(from?: Place): undefined {
    const next = from && this.hits.after(from);
    if (next !== undefined) {
      this.standAt(next, 'stopped');
      return;
    }
    this.#stepEnded('left');
    this.#pace = 'playing';
    this.#goOn();
    this.pace();
  }

  /** What ran was told: where it came to a breakpoint, the run or the step under way stops. */
  cameTo(): void {
    const place = this.hits.next();
    if (this.hits.missed && !this.#hit.missed) {
      this.#stands({ missed: true });
    }
    if (place === undefined) {
      return;
    }
    if (this.#stepping === undefined) {
      this.standAt(place, this.#pace === 'playing' ? 'stopped' : 'paused');
    } else {
      // Where it stands is the step's to say (step-to.ts): the breakpoint may be past it.
      this.#stepEnded('there');
    }
  }

  /** The run stands at the breakpoint at `place`: nothing passes until the person has it go on. */
  standAt(place: Place, pace: 'stopped' | 'paused'): void {
    // A move by hand under way ends here (`pause`), and is told with the stop: no rest of it is kept.
    const cutMove = this.#target;
    this.pause();
    this.#pace = pace;
    // Before the run is told paused, or over: whoever hears it stopped knows where.
    this.#stands({ place, cutMove, hits: this.#hit.hits + 1 });
    this.#seams.paceChanged();
  }

  /** Something passes: the run stands at no breakpoint any more. */
  #goOn(): void {
    if (this.#hit.place !== undefined) {
      this.#stands(nowhere);
    }
  }

  /** Where the run stands is told whole, a move it cut with it: neither outlives the other. */
  #stands(change: Stood | { readonly missed: true }): void {
    this.#hit = { ...this.#hit, ...change };
    this.#seams.emit({ kind: 'hit', ...this.#hit });
  }

  pause(): undefined {
    this.#pace = 'paused';
    this.#target = undefined;
    this.close();
  }

  /** Paused as a step begins: it stands still where it comes to, what already ran among it. */
  hold(): void {
    this.pause();
    this.#seams.paceChanged();
  }

  /** Nothing more is paced: a step under way ends as left, and what the pace stayed for is called off. */
  close(): void {
    this.#stepEnded('left');
    this.#jump.clear();
    this.#answers.clear();
  }

  /**
   * Lets exactly one through, pausing first; why not, where nothing can be. The step is owed, and
   * taken once the runner is quiet, while what is next isn't known: the program still runs, or
   * only plumbing is held, behind a breakpoint, which passes first.
   */
  step(): string | undefined {
    this.pause();
    this.#heardTimers();
    const link = this.#seams.link();
    if (link === undefined) {
      return 'No run lives.';
    }
    const next = this.#next();
    if (link.quiet === undefined || (next === undefined && this.kept.calls.plumbingHeld)) {
      this.#pace = 'stepping';
      this.#goOn();
      this.pace();
    } else if (next === undefined) {
      return 'Nothing is held or waiting on a timer.';
    } else {
      this.#let(next);
    }
    return undefined;
  }

  /** A paused program plays until `step` is there, and is paused there, told as `step.ends`. */
  stepUntil(step: Step): void {
    if (this.#seams.link() === undefined) {
      step.ends('nothing');
      return;
    }
    this.#stepping = step;
    this.#goOn();
    this.#pace = 'playing';
    this.#seams.paceChanged();
    this.pace();
  }

  /** The step being run ends as `end` says, the program paused; nothing where none is. */
  #stepEnded(end: StepEnd): void {
    const stepping = this.#stepping;
    if (stepping !== undefined) {
      this.#stepping = undefined;
      this.#pace = 'paused';
      this.#seams.paceChanged();
      stepping.ends(end);
    }
  }

  /** Lets the next through for the step being run, or ends it (the banner). */
  #stepped({ isThere, hangs }: Step, next: Next): void {
    const { answersWithin = answersWithinUnlessSaid } = this.#seams.watching;
    const { answering, calls, needsPerson } = this.kept;
    if (isThere()) {
      this.#stepEnded('there');
    } else if (next !== undefined && passesAt(next, this.#now)) {
      this.#let(next);
    } else if (hangs()) {
      this.#stepEnded('person');
    } else if (this.#answers.areOver(answering, answersWithin, () => this.pace())) {
      if (next !== undefined) {
        this.#let(next);
      } else if (answering.length === 0) {
        this.#stepEnded(calls.anyForPerson || needsPerson ? 'person' : 'nothing');
      }
    }
  }

  /** Moves the clock by hand as `move` says: by a span, to a time, or to a timer's instant. */
  move(move: Commands['clock']['command']['move']): string | undefined {
    this.#stepEnded('left');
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
    this.#setTo = at;
    if (this.paused || this.#seams.link() === undefined) {
      this.#arrive(at);
      this.tell();
    } else {
      this.#target = Math.max(at, this.#target ?? at);
      this.pace();
    }
    return undefined;
  }

  /** The runner went quiet, or what it told changed: what waits is told as it stands now. */
  heard(): void {
    this.#heardTimers();
    this.tell();
  }

  /** Lets through what the pace lets, if the runner is quiet. Called whenever anything changed. */
  pace(): void {
    this.heard();
    const jumps = this.#seams.link()?.quiet !== undefined && this.#paced();
    if (!jumps) {
      this.#jump.clear();
    }
  }

  /** Takes the step asked while the program ran, where one is owed. */
  #owed(next: Next): void {
    if (this.#pace === 'stepping') {
      this.#pace = 'paused';
      if (next !== undefined) {
        this.#let(next);
      }
    }
  }

  /** Lets through what the pace lets of a quiet runner; whether a jump of the clock is what is next. */
  #paced(): boolean {
    const plumbing = this.kept.calls.plumbingHeld;
    if (plumbing !== undefined && this.#hit.place === undefined) {
      this.#let({ kind: 'answer', call: plumbing });
      return false;
    }
    const next = this.#next();
    if (this.#stepping !== undefined) {
      this.#stepped(this.#stepping, next);
      return false;
    }
    if (this.paused) {
      this.#owed(next);
      return false;
    }
    if (next !== undefined && passesAt(next, this.#now)) {
      this.#let(next);
    } else if (this.#target !== undefined) {
      // A held answer passed above: what is next is a timer ahead, or nothing.
      this.#moving(next?.kind === 'timer' ? next.timer : undefined, this.#target);
    } else if (next !== undefined && !(this.kept.calls.anyOpen || this.kept.needsPerson)) {
      const { lingers = lingersUnlessSaid } = this.#seams.watching;
      if (this.#jump.areOver(['jump'], lingers, () => this.pace())) {
        this.#jump.clear();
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
    this.#goOn();
    if (next.kind === 'answer') {
      const answer = this.kept.calls.take(next.call);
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
      this.kept.moments.fired(timer);
      this.#timers = this.#timers.filter(
        (each) => !(sameRan(each.of, timer.of) && each.at === timer.at),
      );
    }
    this.tell();
  }

  /**
   * Takes the clock on its way to `target`, where it is moved by hand: to `timer`, the next, or
   * there, every timer before it having fired. It stays a moment for modules' answers first.
   */
  #moving(timer: TimerNamed | undefined, target: number): void {
    const { answersWithin = answersWithinUnlessSaid } = this.#seams.watching;
    if (!this.#answers.areOver(this.kept.answering, answersWithin, () => this.pace())) {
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
