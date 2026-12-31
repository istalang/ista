/**
 * One stream of the statement record, as kept (docs/arch/playground.md, The record):
 * the last steps a start's or a context's runs told, up to a size, and how its calls stood
 * before the first of them.
 *
 * - **Kept on both sides of the runner's channel:** by a session, which its pages read, and by
 *   the runner beside what it has yet to tell (runner/told-record.ts), so that a run telling
 *   faster than it is heard is told as it stands (`state`, `stands`) and never event by event.
 *   Hence its home here, beside both and in neither.
 * - **A step is a call beginning, a statement, or a frame ending,** numbered from 0 in the order
 *   told, a number naming one step for the stream's life: a step dropped, or one a `restored`
 *   says never happened, leaves a hole. What follows a step until the next (a variable written,
 *   what a future is of) is kept with it, in the order told: a call's result is written after the
 *   call returned, so a write belongs to the moment it was told at, never to the statement that
 *   began it.
 * - **Two windows, each of a size of its own** (`StepsKept`): the steps of the author's frames, and those of every other's
 *   (a library's lines, the std's calls). A library's loop tells thousands of steps under one line
 *   of the author's, and in one window they pushed out every line the author wrote. Whose a frame
 *   is its call says, so the frames of the author's running are kept (`#authored`); finding them
 *   from the calls as they stand was rejected, which applies every step held at each step told.
 * - **A step dropped leaves what it did with the step held before it** (`Step.lost`,
 *   calls-held.ts), or with the state before them all where none is: each call running, where it
 *   stands, what its variables hold. So the stack at a step held is that state with every step
 *   up to it applied, whatever was dropped between them, and the present is all of them applied.
 *   What dropped steps wrote under a statement still held is told of it once per variable, as it
 *   last stood.
 * - **The state at a step is found by applying the steps up to it.** Keeping a state per step was
 *   rejected: a window's worth of copies, for a read a page makes once per step it shows.
 * - **`restored` drops what never happened** (runtime/observer/record.ts): the steps
 *   told since the event it names, and what followed the last one standing. One naming an event
 *   already folded away, or left with that last step by steps dropped after it, leaves no state to
 *   go back to: the stream holds no step, the calls stay as known with nothing said of where they
 *   stand or what they hold, and the stream says steps were dropped.
 * - **What a future is of is kept beside** (future-causes.ts), by the frame of its call.
 * - Events as the run tells them: turning them into what a page reads is
 *   session/record/shown-values.ts's.
 */

import type { RecordEvent } from '../../runtime/observer/record.ts';
import type { WaitCause } from '../../runtime/observer/waits.ts';
import {
  applied,
  chainFrom,
  copied,
  type Following,
  type FrameHeld,
  type Frames,
  type StepEvent,
  type Written,
} from './calls-held.ts';
import { type CallsLost, copiedLost, lose, lostEvents } from './calls-lost.ts';
import { type CausesKept, FutureCauses } from './future-causes.ts';
import { inOrder, StepWindow } from './step-window.ts';

/** Where an event stands among all its stream was told, `restored` ones counted. */
interface Told<Event> {
  readonly event: Event;
  readonly at: number;
}

/** What the steps dropped from between a step and the next one held did, up to the event `through`. */
interface Lost {
  readonly calls: CallsLost;
  through: number;
}

interface Step extends Told<StepEvent> {
  readonly step: number;
  readonly following: Told<Following>[];
  lost: Lost | undefined;
}

const copiedStep = (step: Step): Step => ({
  ...step,
  following: [...step.following],
  lost: step.lost && { ...step.lost, calls: copiedLost(step.lost.calls) },
});

/**
 * A stream as it stands, whole: what another stream of its size takes to stand the same
 * (`StreamSteps.stands`). Its holder's own, sharing nothing with the stream it is of.
 *
 * This is the shape that crosses the runner's channel (`recordStands.state`,
 * protocol/runner/runner-told.ts), by structured clone alone: it holds maps and sets, so it is
 * never written as JSON, and never reaches a page.
 */
export interface StreamState {
  /** The steps held of the author's frames, the oldest first, and of every other's. */
  readonly authors: readonly Step[];
  readonly others: readonly Step[];
  /** The number of the next step. */
  readonly next: number;
  readonly told: number;
  readonly before: Frames;
  readonly authorsFrom: number;
  readonly othersFrom: number;
  readonly causes: CausesKept;
}

/** The frames of `frames` that are calls of the author's code. */
const authoredOf = (frames: Frames): Set<number> =>
  new Set([...frames.values()].filter(({ whose }) => whose === 'author').map(({ frame }) => frame));

/**
 * A step as read: its number, the function its frame is a call of (none for a frame whose call
 * the stream lost), and what the statement it is wrote, in the order written.
 */
export interface StepRead {
  readonly step: number;
  readonly event: StepEvent;
  readonly function: number | undefined;
  readonly changed: readonly Written[];
}

/** What a read knows of the frames as it goes through the steps. */
interface Known {
  /** By frame: the function it is a call of. */
  readonly called: Map<number, number>;
  /** By frame: the statement read that it stands at, which its writes are of. */
  readonly open: Map<number, Written[]>;
}

/** `known` once `event` was told: a frame's next step ends the writes of the statement it stood at. */
function noted({ called, open }: Known, event: StepEvent | Following): void {
  if (event.kind === 'call') {
    called.set(event.frame, event.function);
  } else if (event.kind === 'set') {
    open.get(event.frame)?.push(event);
  } else if (event.kind !== 'of') {
    open.delete(event.frame);
  }
}

/** How many steps a stream keeps: of the author's frames, and of every other's. */
export interface StepsKept {
  readonly authors: number;
  readonly others: number;
}

export interface StreamSpan {
  readonly first: number;
  readonly last: number;
  readonly authorsFrom: number;
  readonly othersFrom: number;
}

export class StreamSteps {
  readonly #kept: StepsKept;
  /** The steps held of the author's frames, and of every other's (the banner). */
  readonly #authors = new StepWindow<Step>();
  readonly #others = new StepWindow<Step>();
  /** The frames running that are calls of the author's code. */
  #authored = new Set<number>();
  /** The number of the next step. */
  #next = 0;
  /** How many events were told, `restored` ones among them. */
  #told = 0;
  /** How the calls stood before the oldest step held. */
  #before: Frames = new Map();
  /** The number after the last step of the author's frames that left it; 0 with none. */
  #authorsFrom = 0;
  /** The same of every other frame's steps. */
  #othersFrom = 0;
  readonly #causes: FutureCauses;

  /** A stream keeping the last steps `kept` says. */
  constructor(kept: StepsKept) {
    this.#kept = kept;
    this.#causes = new FutureCauses(kept.authors);
  }

  /**
   * The numbers of the oldest and the newest step held, `last` below `first` with none; and
   * `authorsFrom`, the number from which every step of the author's frames is held: below it some
   * were dropped, 0 with none. `othersFrom` is the same of every other frame's steps. So a step
   * not held below one of them was dropped, and one above `last` was never told.
   */
  get span(): StreamSpan {
    const first = this.#oldest()?.step ?? this.#next;
    return {
      first,
      last: this.#newest()?.step ?? first - 1,
      authorsFrom: this.#authorsFrom,
      othersFrom: this.#othersFrom,
    };
  }

  /**
   * The number of the newest step held that was told among the stream's first `events` events:
   * where the stream stood then (runtime `LogRecord.recorded`); none where it holds no such step.
   */
  stepToldBy(events: number): number | undefined {
    const told = [this.#authors, this.#others].map(
      (window) => window.newestWhere(({ at }) => at < events)?.step ?? -1,
    );
    const newest = Math.max(...told);
    return newest < 0 ? undefined : newest;
  }

  /** The stream as it stands, whole. */
  get state(): StreamState {
    return {
      authors: this.#authors.steps.map(copiedStep),
      others: this.#others.steps.map(copiedStep),
      next: this.#next,
      told: this.#told,
      before: copied(this.#before),
      authorsFrom: this.#authorsFrom,
      othersFrom: this.#othersFrom,
      causes: this.#causes.kept,
    };
  }

  /** Stands as `state` says, a stream of its size's: whatever it held is dropped. */
  stands(state: StreamState): void {
    const { authors, others, next, told, before, authorsFrom, othersFrom, causes } = state;
    this.#authors.hold(authors.map(copiedStep));
    this.#others.hold(others.map(copiedStep));
    this.#next = next;
    this.#told = told;
    this.#before = copied(before);
    this.#authorsFrom = authorsFrom;
    this.#othersFrom = othersFrom;
    this.#causes.stands(causes);
    this.#authored = authoredOf(this.#at(undefined));
  }

  /** The steps held, in the order told. */
  #steps(): Iterable<Step> {
    return inOrder(this.#authors.steps, this.#others.steps);
  }

  #oldest(): Step | undefined {
    const [authors, others] = [this.#authors.oldest, this.#others.oldest];
    return authors !== undefined && (others === undefined || authors.step < others.step)
      ? authors
      : others;
  }

  #newest(): Step | undefined {
    const [authors, others] = [this.#authors.newest, this.#others.newest];
    return authors !== undefined && (others === undefined || authors.step > others.step)
      ? authors
      : others;
  }

  /** The step numbered `step`, where it is held. */
  #numbered(step: number): Step | undefined {
    return [this.#authors.upTo(step), this.#others.upTo(step)].find((held) => held?.step === step);
  }

  /** What the frame `frame`'s future is of, where its code said. */
  causeOf(frame: number): WaitCause | undefined {
    return this.#causes.of(frame);
  }

  /** Keeps `told`, the stream's next. */
  heard(told: RecordEvent): void {
    const at = this.#told;
    this.#told += 1;
    if (told.kind === 'restored') {
      this.#restored(told.kept);
      this.#told = told.kept + 1;
      return;
    }
    const event = this.#causes.withEnded(told);
    if (event.kind === 'set' || event.kind === 'of') {
      if (event.kind === 'of') {
        this.#causes.said(event.frame, event.of, at);
      }
      this.#follows({ event, at });
      return;
    }
    if (event.kind === 'return' || event.kind === 'unwound') {
      this.#causes.ended(event.frame, at);
    }
    const window = this.#windowOf(event);
    window.push({ step: this.#next, event, at, following: [], lost: undefined });
    this.#next += 1;
    if (window.size > (window === this.#authors ? this.#kept.authors : this.#kept.others)) {
      this.#drops(window);
    }
  }

  /** `told` follows the newest step held, or what steps dropped after it did; with none, the state before. */
  #follows(told: Told<Following>): void {
    const last = this.#newest();
    if (last === undefined) {
      applied(this.#before, this.#causes.withKnown(told.event));
    } else if (last.lost === undefined) {
      last.following.push(told);
    } else {
      lose(last.lost.calls, this.#causes.withKnown(told.event));
      last.lost.through = told.at;
    }
  }

  /** The window holding the steps of `event`'s frame, which it begins or ends in `#authored`. */
  #windowOf(event: StepEvent): StepWindow<Step> {
    const { kind, frame } = event;
    const authored = kind === 'call' ? event.whose === 'author' : this.#authored.has(frame);
    if (kind === 'call' && authored) {
      this.#authored.add(frame);
    } else if (kind === 'return' || kind === 'unwound') {
      this.#authored.delete(frame);
    }
    return authored ? this.#authors : this.#others;
  }

  /** The oldest step of `window` is held no more. */
  #drops(window: StepWindow<Step>): void {
    const oldest = window.shift();
    if (oldest === undefined) {
      return;
    }
    // Its window's oldest: whatever is held before it is the other window's.
    const other = window === this.#authors ? this.#others : this.#authors;
    this.#leaves(oldest, other.upTo(oldest.step));
    if (window === this.#authors) {
      this.#authorsFrom = oldest.step + 1;
    } else {
      this.#othersFrom = oldest.step + 1;
    }
    this.#causes.heldFrom(this.#oldest()?.at ?? this.#told);
  }

  /**
   * What `left` did, a step held no more, stays with `before`, the step held before it, or with
   * the state before every step held where there is none.
   */
  #leaves(left: Step, before: Step | undefined): void {
    if (before !== undefined) {
      const through = left.lost?.through ?? left.following.at(-1)?.at ?? left.at;
      before.lost = { calls: before.lost?.calls ?? new Map(), through };
    }
    const lost = before?.lost?.calls;
    const kept = (event: StepEvent | Following) =>
      lost === undefined ? applied(this.#before, event) : lose(lost, event);
    kept(left.event);
    for (const { event } of left.following) {
      kept(this.#causes.withKnown(event));
    }
    for (const event of lostEvents(left.lost?.calls)) {
      kept(event);
    }
  }

  /** Only the first `kept` events told stand. */
  #restored(kept: number): void {
    this.#causes.restored(kept);
    const held = [...this.#steps()];
    const standing = held.filter(({ at }) => at < kept);
    const last = standing.at(-1);
    last?.following.splice(0, last.following.length, ...last.following.filter((f) => f.at < kept));
    // What is known of the calls only as it stood after `kept`: folded into the state before the
    // steps held, or left with the last step standing by steps dropped after it.
    const past =
      last === undefined
        ? kept < (held[0]?.at ?? this.#told - 1)
        : (last.lost?.through ?? -1) >= kept;
    for (const window of [this.#authors, this.#others]) {
      window.hold(past ? [] : window.steps.filter(({ at }) => at < kept));
    }
    if (past) {
      for (const step of standing) {
        this.#leaves(step, undefined);
      }
      this.#authorsFrom = this.#next;
      this.#othersFrom = this.#next;
      for (const frame of this.#before.values()) {
        frame.at = undefined;
        frame.variables.clear();
      }
    }
    this.#authored = authoredOf(this.#at(undefined));
  }

  /**
   * How the calls stand as the step `asked` begins: once the steps held up to it are applied, with
   * what followed each before it and what steps dropped between them did. What followed `asked`,
   * the writes of the line it is, is not there yet; a frame it ends stays. With none asked, how
   * they stand now.
   */
  #at(asked: Step | undefined): Frames {
    const frames = copied(this.#before);
    for (const step of this.#steps()) {
      applied(frames, step.event, step === asked ? 'stays' : 'leaves');
      if (step === asked) {
        break;
      }
      for (const { event } of step.following) {
        applied(frames, event);
      }
      for (const event of lostEvents(step.lost?.calls)) {
        applied(frames, event);
      }
    }
    return frames;
  }

  /**
   * The steps numbered `from` to `to`, both among them, that are held; each statement with what it
   * wrote: what its frame wrote from it to that frame's next statement, calls it made between them
   * included, and what steps dropped between them wrote once per variable.
   */
  read(from: number, to: number): readonly StepRead[] {
    const read: (StepRead & { readonly changed: Written[] })[] = [];
    const known: Known = {
      called: new Map([...this.#before].map(([frame, held]) => [frame, held.function])),
      open: new Map(),
    };
    for (const { step, event, following, lost } of this.#steps()) {
      if (step > to && known.open.size === 0) {
        break;
      }
      noted(known, event);
      if (step >= from && step <= to) {
        const changed: Written[] = [];
        read.push({ step, event, function: known.called.get(event.frame), changed });
        if (event.kind === 'statement') {
          known.open.set(event.frame, changed);
        }
      }
      for (const after of following) {
        noted(known, after.event);
      }
      for (const after of lostEvents(lost?.calls)) {
        noted(known, after);
      }
    }
    return read;
  }

  /**
   * The stack at the step numbered `step`, innermost first: the frame the step is of, then each
   * that called it, as they stood as it began, what it wrote not there yet; none for a step not
   * held. A frame the step ends is still its innermost.
   */
  stackAt(step: number): readonly FrameHeld[] | undefined {
    const asked = this.#numbered(step);
    return asked && chainFrom(this.#at(asked), asked.event.frame);
  }

  /**
   * `stackAt(step)` for a holder that keeps it past the step's drop: each value says what its
   * futures are of as known now, which the stream forgets once their calls ended and left it.
   */
  stackKept(step: number): readonly FrameHeld[] | undefined {
    return this.stackAt(step)?.map((held) => ({
      ...held,
      variables: new Map(
        [...held.variables].map(([variable, value]) => [variable, this.#causes.known(value)]),
      ),
    }));
  }

  /**
   * The stack of the running frame `frame` as it stands now, innermost first: itself, then each
   * that called it; none for a frame that runs no more. Kept whatever steps were dropped.
   */
  stackOf(frame: number): readonly FrameHeld[] | undefined {
    return chainFrom(this.#at(undefined), frame);
  }
}
