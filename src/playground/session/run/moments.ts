/**
 * The moments of a run, as its session tells them (docs/arch/playground.md, The run): what
 * happened in each stream, in the one order over all of them, kept for the run's life.
 *
 * - **Read off how a stream stood and stands** (starts-and-contexts.ts): which waits are gone, what
 *   it awaits now, how it ended, whether it saved. Nothing of the runtime tells a moment itself.
 * - **Told as the runner next goes quiet** (`tell`), in the order they happened, each with the
 *   step and the time of when it did. What a wait is on is read only then: the call a delegated
 *   job's live code makes is made after the commit that awaits the job, and a moment told is
 *   never told again.
 * - **A wait gone was answered where its answer is known to have passed:** a call's or a job's
 *   call done, a timer the session fired, a context at rest or over. A `select` lets go of the
 *   others, which are not told answered. With none known, every wait gone is: something ran it
 *   on, and what did is not the session's to know (a wait told `other`, a future of live code
 *   that is no call's). A `select` among such alone tells each of them answered.
 * - **A stretch ends once:** a stream told again as it stood (the runtime's bookkeeping commits)
 *   tells nothing.
 */

import type { Awaited } from '../../protocol/awaited.ts';
import type { EventOf, MomentWhat } from '../../protocol/page-events.ts';
import { type RanBy, streamOf, type TimerNamed } from '../../protocol/ran-by.ts';
import type { RecordedValue } from '../../protocol/record/record-protocol.ts';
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

/** How a stream came to stand as it does. */
export interface Stood {
  /** How it came to run, where it stood at rest or not at all. */
  readonly began?: Extract<MomentWhat, { readonly kind: 'began' | 'called' }>;
  /** The waits it stood on that it stands on no more. */
  readonly gone: readonly WaitHeard[];
  /** The waits it stands on. */
  readonly waits: readonly WaitHeard[];
  /** Whether any of `waits` is one it did not stand on before. */
  readonly awaitsMore: boolean;
  readonly end?:
    | { readonly kind: 'returned'; readonly value: RecordedValue | undefined }
    | { readonly kind: 'failed'; readonly message: string }
    | { readonly kind: 'unsettled' };
  /** Whether it stands so by a commit of its own. */
  readonly saved: boolean;
}

interface MomentSeams {
  readonly emit: (event: EventOf<'moment'>) => void;
  readonly now: () => number;
  /** Where the stream of `of` stands in its statement record. */
  readonly stoodAt: (of: RanBy) => StoodAt;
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
  /** Whether a stretch of it runs: it began or was answered, and has not ended since. */
  runs: boolean;
  /** The step it stood at by its last moment. */
  step: number | undefined;
  /** The latest instant the session fired its timers through. */
  firedThrough: number | undefined;
}

export class Moments {
  readonly #seams: MomentSeams;
  readonly #streams = new Map<string, Stream>();
  #happened: Happened[] = [];
  #count = 0;

  constructor(seams: MomentSeams) {
    this.#seams = seams;
  }

  /** The session fired `timer`: its run's timers due by then passed. */
  fired({ of, at }: TimerNamed): void {
    const stream = this.#stream(of);
    stream.firedThrough = Math.max(at, stream.firedThrough ?? at);
  }

  /** The stream of `of` stands as `stood` says: the moments that took it there happened now. */
  stood(of: RanBy, { began, gone, waits, awaitsMore, end, saved }: Stood): void {
    const stream = this.#stream(of);
    const before = { step: stream.step, site: undefined };
    const now = this.#seams.stoodAt(of);
    if (began !== undefined) {
      this.#happens(of, before, () => began);
    }
    const answered = this.#answered(of, gone, end === undefined);
    for (const { wait, on, outcome } of answered) {
      const what = { kind: 'answered', on, ...(outcome === undefined ? {} : { outcome }) } as const;
      this.#happens(of, { ...before, site: wait.site }, () => what);
    }
    const ran = stream.runs || began !== undefined || answered.length > 0;
    if (end !== undefined) {
      this.#happens(of, now, () => end);
    } else if (waits.length > 0 && (ran || awaitsMore)) {
      const { awaited } = this.#seams;
      const what = () =>
        ({ kind: 'awaited', on: waits.map(({ wait }) => awaited(of, wait)) }) as const;
      this.#happens(of, { ...now, site: waits[0]?.wait.site ?? now.site }, what);
    }
    stream.runs = ran && end === undefined && waits.length === 0;
    stream.step = now.step;
    if (saved && end?.kind !== 'failed') {
      const what = savedAfter(answered[0]);
      this.#happens(of, { ...now, site: waits[0]?.wait.site ?? now.site }, () => what);
    }
  }

  /** Tells every moment that happened since this was last asked, in order. */
  tell(): void {
    const happened = this.#happened;
    this.#happened = [];
    for (const { what, ...moment } of happened) {
      this.#seams.emit({ kind: 'moment', moment: this.#count, ...moment, what: what() });
      this.#count += 1;
    }
  }

  #stream(of: RanBy): Stream {
    const name = streamOf(of);
    const stream = this.#streams.get(name) ?? {
      runs: false,
      step: undefined,
      firedThrough: undefined,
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
