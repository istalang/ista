/**
 * The moments of a run, as its session tells them (docs/arch/playground.md, The run): what
 * happened in each stream, in the one order over all of them, kept for the run's life.
 *
 * - **Read off what a stream's change tells** (starts-and-contexts.ts): the calls that began and
 *   returned in it, which its commit says (runtime `Commit.calls`), a start's end, the waits
 *   gone and those it stands on now, whether it saved.
 * - **In a change, in this order:** how it came to run and the calls that began before any
 *   returned, each answer, then the returns and the calls after them as they came, its end or
 *   what it awaits, the save. Which of a call and an answer came first in one segment is not
 *   told, and nothing reads it.
 * - **Told as the runner next goes quiet** (`tell`), in the order they happened, each with the
 *   step and the time of when it did. What a wait is on is read only then: the call a delegated
 *   job's live code makes is made after the commit that awaits the job, and a moment told is
 *   never told again.
 * - **A wait gone was answered where its answer is known to have passed:** a call's or a job's
 *   call done, a timer the session fired, a context at rest or over. A `select` lets go of the
 *   others, which are not told answered. With none known, every wait gone is: something ran it
 *   on, and what did is not the session's to know (a wait told `other`, a future of live code
 *   that is no call's). A `select` among such alone tells each of them answered.
 * - **A save is told after the end of the stretch it saved:** a commit taken while the stream
 *   runs on (`Stood.runs`: a call of it open under no wait of the person's) saves a stretch
 *   whose return a later commit tells, and the save is told behind that. A stretch that failed
 *   never saved.
 * - **A stretch ends once:** a stream told again as it stood (the runtime's bookkeeping commits)
 *   tells nothing.
 * - **Each says how its stream stood from it** (`stood`), so a page looking back derives no
 *   standing of its own: the last moment of a change and its save as the session keeps the
 *   stream by that change (`Stood.as`), its waits read as the moment is told; one before them
 *   running, or returned until the call after it, since the change went on at once.
 * - **And says nothing `stood` says:** what it awaits and why it failed are the standing's alone,
 *   so no reader has two answers to compare. What a call returned is what happened, the moment's
 *   own: its stream stands by it only where it came to rest.
 * - **Every step has an owner as the runner goes quiet:** a stream that waits and ran lines since
 *   its last moment (a start serving its context's job) is told `ran` there, standing as it
 *   stood, so those lines are places at the time they ran and never its next stop's, days later.
 *   One whose stretch runs on, or that is over, is told none: its own stop owns what it runs.
 * - **How a stream ended is one fact** (`Stood.end`): what ended it and the wait it ended at,
 *   which is where it is told to have, never at its record's last step, which may be another's
 *   work in its stream.
 */

import { waitStoodOn } from '../../history/waits-stood.ts';
import { type Awaited, callAwaited, type WaitShown } from '../../protocol/awaited.ts';
import type { EventOf, MomentWhat, Standing } from '../../protocol/page-events.ts';
import { type RanBy, ranOf, streamOf, type TimerNamed } from '../../protocol/ran-by.ts';
import type { Outcome, WaitTold } from '../../protocol/runner/runner-told.ts';
import type { StoodAt } from '../record/statement-record.ts';

/**
 * A wait as heard, with when it first was. One wait is one of these while it stands, told again
 * or its cause known better, so a moment that happened reads what it is on as known when told.
 */
export interface WaitHeard {
  wait: WaitTold;
  readonly since: number;
}

/**
 * What ran in a stream: it began, a call into it began, or a call of it returned its value, as its
 * record shows one; none where its run tells no record.
 */
export type Ran =
  | Extract<MomentWhat, { readonly kind: 'called' | 'returned' }>
  | { readonly kind: 'began' };

type Answered = Extract<MomentWhat, { readonly kind: 'answered' }>;

/** How a stream came to stand as it does. */
export interface Stood {
  /** What ran in it since it last stood, in order. */
  readonly ran: readonly Ran[];
  /** Whether it runs on as it stands: on no wait, not ended, and no call of it left to return. */
  readonly runs: boolean;
  /** The waits it stood on that it stands on no more. */
  readonly gone: readonly WaitHeard[];
  /** The waits it stands on. */
  readonly waits: readonly WaitHeard[];
  /** Whether any of `waits` is one it did not stand on before. */
  readonly awaitsMore: boolean;
  /**
   * How it ended, where it did by no return, and the wait it ended at, where its end came as it
   * waited (a crash let through, its run's end); none while it goes on.
   */
  readonly end?: { readonly what: 'failed' | 'unsettled'; readonly at?: WaitTold };
  /** Whether it stands so by a commit of its own. */
  readonly saved: boolean;
  /** How the session keeps it standing by this, beside its waits. */
  readonly as: StoodAs;
}

/** How a start or a context stands, but for where it waits. */
export type StoodAs = Pick<Standing, 'state' | 'returned' | 'error'>;

interface MomentSeams {
  readonly emit: (event: EventOf<'moment'>) => void;
  readonly now: () => number;
  /**
   * Where the stream of `of` stands in its statement record, a moment standing there: in the
   * frame `frame`, where it waits in one, else at its last step.
   */
  readonly momentAt: (of: RanBy, frame: number | undefined) => StoodAt;
  /** The last step of the stream of `of` now, asked with no moment standing there. */
  readonly stepNow: (of: RanBy) => number | undefined;
  /** What `of` awaits by `wait`, as known now. */
  readonly awaited: (of: RanBy, wait: WaitTold) => Awaited;
  /** The wait `heard` of `of` as a page is told it, as known now. */
  readonly shown: (of: RanBy, heard: WaitHeard) => WaitShown;
  /** How the call `call` was answered, once its answer passed. */
  readonly passed: (call: number) => Outcome | undefined;
  /** Whether the context `name` stands at rest or is over. */
  readonly isAtRest: (name: string) => boolean;
}

/** A moment that happened, with what is read of it only as it is told. */
interface Happened extends Omit<EventOf<'moment'>, 'kind' | 'moment' | 'what' | 'stood'> {
  readonly what: () => MomentWhat;
  readonly stood: () => Standing;
}

const running: Standing = { state: 'running', waits: [] };

/** How what ran or was answered leaves its stream where its change goes on (the banner). */
const goingOn = (what: Ran | Answered): Standing =>
  what.kind === 'returned'
    ? {
        state: 'returned',
        waits: [],
        ...(what.value === undefined ? {} : { returned: what.value }),
      }
    : running;

/** A stream between its moments. */
interface Stream {
  /** Whether a stretch of it runs, as it last stood (`Stood.runs`). */
  runs: boolean;
  /** The step it stood at by its last moment. */
  step: number | undefined;
  /** The latest instant the session fired its timers through. */
  firedThrough: number | undefined;
  /** The save of the stretch running, told once it ends (the banner). */
  saved: MomentWhat | undefined;
  /** Where it waits: the line it stopped on and how it was left standing, which a `ran` of it keeps. */
  waiting:
    | {
        readonly site: StoodAt['site'];
        readonly frame: number | undefined;
        readonly left: () => Standing;
      }
    | undefined;
}

export class Moments {
  readonly #seams: MomentSeams;
  readonly #streams = new Map<string, Stream>();
  #happened: Happened[] = [];
  /** Never changed once handed out: a list of them is the key of what is derived from it. */
  #told: readonly EventOf<'moment'>[] = [];

  constructor(seams: MomentSeams) {
    this.#seams = seams;
  }

  /** The number of the next moment to happen: how many did, told or not yet. */
  get next(): number {
    return this.#told.length + this.#happened.length;
  }

  /** The session fired `timer`: its run's timers due by then passed. */
  fired({ of, at }: TimerNamed): void {
    const stream = this.#stream(of);
    stream.firedThrough = Math.max(at, stream.firedThrough ?? at);
  }

  /** The stream of `of` stands as `stood` says: the moments that took it there happened now. */
  stood(of: RanBy, stood: Stood): void {
    const stream = this.#stream(of);
    if (stood.end?.at !== undefined) {
      // Ended at its wait, not at its last step: what it ran since is told first, and owned.
      this.#ranIn(of, stream);
    }
    const before = { step: stream.step, site: undefined };
    const now = this.#seams.momentAt(of, frameStoodIn(stood.waits));
    const firstReturn = stood.ran.findIndex(({ kind }) => kind === 'returned');
    const lead = firstReturn < 0 ? stood.ran : stood.ran.slice(0, firstReturn);
    const rest = stood.ran.slice(lead.length);
    const { end } = stood;
    const answered = this.#answered(of, stood.gone, end === undefined);
    const left = (): Standing => ({
      ...stood.as,
      waits: stood.waits.map((heard) => this.#seams.shown(of, heard)),
    });
    const ran = stream.runs || stood.ran.length > 0 || answered.length > 0;
    // A stretch a return ended stopped at no wait: one still standing was awaited before it.
    const stopped = ran && stood.ran.at(-1)?.kind !== 'returned';
    const stops = end !== undefined || (stood.waits.length > 0 && (stopped || stood.awaitsMore));
    const went = [
      ...lead.map((what) => ({ what, at: before })),
      ...answered.map(({ wait, on, outcome }) => ({
        what: { kind: 'answered', on, ...(outcome === undefined ? {} : { outcome }) } as const,
        at: { ...before, site: wait.site },
      })),
      ...rest.map((what) => ({ what, at: now })),
    ];
    for (const [index, { what, at }] of went.entries()) {
      // With no stop told, the last of them is the change's last: the stream stands as left.
      const isLast = !stops && index === went.length - 1;
      this.#happens(of, at, () => what, isLast ? left : () => goingOn(what));
    }
    const saved = stood.saved ? savedAfter(answered[0]) : undefined;
    this.#stopped(of, now, stood, { stops, saved, left });
  }

  /**
   * How the stream of `of` stands at `now`: its end or what it awaits, where its stop is told
   * (`stops`), then the save of the stretch, its own (`saved`) or one held for it. Each leaves it
   * standing as `left` says.
   */
  #stopped(
    of: RanBy,
    now: StoodAt,
    { waits, end, runs }: Stood,
    { stops, saved, left }: Stopping,
  ): void {
    const stream = this.#stream(of);
    const stoodOn = waitStoodOn(waits.map(({ wait }) => wait));
    const at = { ...now, site: stoodOn?.site ?? now.site };
    if (end !== undefined) {
      const ended = end.at === undefined ? now : { step: stream.step, site: end.at.site };
      this.#happens(of, ended, () => ({ kind: end.what }), left);
    } else if (stops) {
      this.#happens(of, at, () => ({ kind: 'awaited' }), left);
    }
    stream.runs = runs;
    const waitsOn = end === undefined && !runs && waits.length > 0;
    stream.waiting = waitsOn ? { site: at.site, frame: stoodOn?.frame, left } : undefined;
    const what = saved ?? stream.saved;
    stream.saved = stream.runs ? what : undefined;
    if (what !== undefined && !stream.runs && end?.what !== 'failed') {
      this.#happens(of, at, () => what, left);
    }
  }

  /** Every moment told, by its number. */
  get told(): readonly EventOf<'moment'>[] {
    return this.#told;
  }

  /** The stream of `of` ran lines since its last moment, where it waits and did (the banner). */
  #ranIn(of: RanBy, stream: Stream): void {
    const { waiting } = stream;
    if (waiting !== undefined && (this.#seams.stepNow(of) ?? -1) > (stream.step ?? -1)) {
      // It stands where it stopped: what it ran since is another's work, no line of its own.
      const { step } = this.#seams.momentAt(of, waiting.frame);
      this.#happens(of, { step, site: waiting.site }, () => ({ kind: 'ran' }), waiting.left);
    }
  }

  /**
   * Tells every moment that happened since this was last asked, in order: asked as the runner
   * goes quiet, so what ran by then with no stop of its own is told first.
   */
  tell(): void {
    for (const [name, stream] of this.#streams) {
      this.#ranIn(ranOf(name), stream);
    }
    const happened = this.#happened;
    if (happened.length === 0) {
      return;
    }
    this.#happened = [];
    const from = this.#told.length;
    const told = happened.map(
      ({ what, stood, ...moment }, at) =>
        ({ kind: 'moment', moment: from + at, ...moment, what: what(), stood: stood() }) as const,
    );
    this.#told = [...this.#told, ...told];
    for (const moment of told) {
      this.#seams.emit(moment);
    }
  }

  #stream(of: RanBy): Stream {
    const name = streamOf(of);
    const stream = this.#streams.get(name) ?? {
      runs: false,
      step: undefined,
      firedThrough: undefined,
      saved: undefined,
      waiting: undefined,
    };
    this.#streams.set(name, stream);
    return stream;
  }

  #happens(
    of: RanBy,
    { step, site }: StoodAt,
    what: () => MomentWhat,
    stood: () => Standing,
  ): void {
    // Here alone: a stream told again as it stood tells no moment, and what it ran since is still to be.
    this.#stream(of).step = step;
    this.#happened.push({ stream: streamOf(of), step, at: this.#seams.now(), site, what, stood });
  }

  /**
   * The waits of `gone` that were answered (the banner), each with what it was on and how;
   * `ranOn` says the stream goes on, so with none known every one was.
   */
  #answered(of: RanBy, gone: readonly WaitHeard[], ranOn: boolean) {
    const { awaited, passed, isAtRest } = this.#seams;
    const { firedThrough } = this.#stream(of);
    const each = gone.map(({ wait }) => {
      const on = awaited(of, wait);
      const call = callAwaited(on);
      const outcome = call === undefined ? undefined : passed(call);
      const isKnown =
        outcome !== undefined ||
        (wait.kind === 'timer' && firedThrough !== undefined && wait.until <= firedThrough) ||
        (wait.kind === 'instance' && isAtRest(wait.instance));
      return { wait, on, outcome, isKnown };
    });
    const known = each.filter(({ isKnown }) => isKnown);
    return known.length > 0 || !ranOn ? known : each;
  }
}

/** How a stream's stop is told: whether its end or what it awaits is, its own save, and how it is left standing. */
interface Stopping {
  readonly stops: boolean;
  readonly saved: MomentWhat | undefined;
  readonly left: () => Standing;
}

/** The frame a stream standing on `waits` waits in, where one names it. */
const frameStoodIn = (waits: readonly WaitHeard[]): number | undefined =>
  waitStoodOn(waits.map(({ wait }) => wait))?.frame;

/** A save, of the stretch `answered` began where an answer did. */
const savedAfter = (
  answered: { readonly on: Awaited; readonly outcome: Outcome | undefined } | undefined,
): MomentWhat => ({
  kind: 'saved',
  ...(answered === undefined ? {} : { awaited: answered.on }),
  ...(answered?.outcome === undefined ? {} : { outcome: answered.outcome }),
});
