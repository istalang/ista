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
 */

import type { Awaited } from '../../protocol/awaited.ts';
import type { EventOf, MomentWhat } from '../../protocol/page-events.ts';
import { type RanBy, streamOf, type TimerNamed } from '../../protocol/ran-by.ts';
import type { Outcome, WaitTold } from '../../protocol/runner-told.ts';
import type { StoodAt } from '../record/statement-record.ts';

/**
 * A wait as heard, with when it first was. One wait is one of these while it stands, told again
 * or its cause known better, so a moment that happened reads what it is on as known when told.
 */
export interface WaitHeard {
  wait: WaitTold;
  readonly since: number;
}

/** What ran in a stream: it began, a call into it began, or a call of it returned. */
export type Ran = Extract<MomentWhat, { readonly kind: 'began' | 'called' | 'returned' }>;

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
  /** How it ended, where it did by no return. */
  readonly end?: Extract<MomentWhat, { readonly kind: 'failed' | 'unsettled' }>;
  /**
   * The wait it failed at, where a failure came into it as it waited (a crash let through): its
   * end is told there, not at its record's last step, which may be another's work in its stream.
   */
  readonly failedAt?: WaitHeard;
  /** Whether it stands so by a commit of its own. */
  readonly saved: boolean;
}

interface MomentSeams {
  readonly emit: (event: EventOf<'moment'>) => void;
  readonly now: () => number;
  /** Where the stream of `of` stands in its statement record, a moment standing there. */
  readonly momentAt: (of: RanBy) => StoodAt;
  /** What `of` awaits by `wait`, as known now. */
  readonly awaited: (of: RanBy, wait: WaitTold) => Awaited;
  /** How the call `call` was answered, once its answer passed. */
  readonly passed: (call: number) => Outcome | undefined;
  /** Whether the context `name` stands at rest or is over. */
  readonly isAtRest: (name: string) => boolean;
}

/** A moment that happened, with what is read of it only as it is told. */
interface Happened extends Omit<EventOf<'moment'>, 'kind' | 'moment' | 'what'> {
  readonly what: () => MomentWhat;
}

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
}

export class Moments {
  readonly #seams: MomentSeams;
  readonly #streams = new Map<string, Stream>();
  #happened: Happened[] = [];
  readonly #told: EventOf<'moment'>[] = [];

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
    const before = { step: stream.step, site: undefined };
    const now = this.#seams.momentAt(of);
    const firstReturn = stood.ran.findIndex(({ kind }) => kind === 'returned');
    const lead = firstReturn < 0 ? stood.ran : stood.ran.slice(0, firstReturn);
    const rest = stood.ran.slice(lead.length);
    const answered = this.#answered(of, stood.gone, stood.end === undefined);
    for (const what of lead) {
      this.#happens(of, before, () => what);
    }
    for (const { wait, on, outcome } of answered) {
      const what = { kind: 'answered', on, ...(outcome === undefined ? {} : { outcome }) } as const;
      this.#happens(of, { ...before, site: wait.site }, () => what);
    }
    for (const what of rest) {
      this.#happens(of, now, () => what);
    }
    const ran = stream.runs || stood.ran.length > 0 || answered.length > 0;
    this.#stopped(of, now, stood, {
      // A stretch a return ended stopped at no wait: one still standing was awaited before it.
      stopped: ran && stood.ran.at(-1)?.kind !== 'returned',
      saved: stood.saved ? savedAfter(answered[0]) : undefined,
    });
  }

  /**
   * How the stream of `of` stands at `now`: its end or what it awaits, where a stretch `stopped`
   * there or it awaits more, then the save of the stretch, its own (`saved`) or one held for it.
   */
  #stopped(
    of: RanBy,
    now: StoodAt,
    { waits, awaitsMore, end, failedAt, runs }: Stood,
    { stopped, saved }: { readonly stopped: boolean; readonly saved: MomentWhat | undefined },
  ): void {
    const stream = this.#stream(of);
    const at = { ...now, site: waits[0]?.wait.site ?? now.site };
    if (end !== undefined) {
      const ended = failedAt === undefined ? now : { step: stream.step, site: failedAt.wait.site };
      this.#happens(of, ended, () => end);
    } else if (waits.length > 0 && (stopped || awaitsMore)) {
      const { awaited } = this.#seams;
      this.#happens(of, at, () => ({
        kind: 'awaited',
        on: waits.map(({ wait }) => awaited(of, wait)),
      }));
    }
    stream.runs = runs;
    stream.step = now.step;
    const what = saved ?? stream.saved;
    stream.saved = stream.runs ? what : undefined;
    if (what !== undefined && !stream.runs && end?.kind !== 'failed') {
      this.#happens(of, at, () => what);
    }
  }

  /** Every moment told, by its number. */
  get told(): readonly EventOf<'moment'>[] {
    return this.#told;
  }

  /** Tells every moment that happened since this was last asked, in order. */
  tell(): void {
    const happened = this.#happened;
    this.#happened = [];
    for (const { what, ...moment } of happened) {
      const told = { kind: 'moment', moment: this.#told.length, ...moment, what: what() } as const;
      this.#told.push(told);
      this.#seams.emit(told);
    }
  }

  #stream(of: RanBy): Stream {
    const name = streamOf(of);
    const stream = this.#streams.get(name) ?? {
      runs: false,
      step: undefined,
      firedThrough: undefined,
      saved: undefined,
    };
    this.#streams.set(name, stream);
    return stream;
  }

  #happens(of: RanBy, { step, site }: StoodAt, what: () => MomentWhat): void {
    this.#happened.push({ stream: streamOf(of), step, at: this.#seams.now(), site, what });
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
      const outcome = on.call === undefined ? undefined : passed(on.call);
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

/** A save, of the stretch `answered` began where an answer did. */
function savedAfter(
  answered: { readonly on: Awaited; readonly outcome: Outcome | undefined } | undefined,
): MomentWhat {
  const { on, outcome } = answered ?? {};
  return { kind: 'saved', awaited: on, ...(outcome === undefined ? {} : { outcome }) };
}
