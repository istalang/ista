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
 * - **Two windows, each of a size of its own** (`StepsKept`, step-window.ts): the steps of the
 *   author's frames, and those of every library's, the std's among them. A library's
 *   loop tells thousands of steps under one line of the author's, and in one window they pushed
 *   out every line the author wrote. Whose a frame is, the path of the function it calls says
 *   (`IsLibrary`); the frames of the author's running are kept (`#authored`); finding them from
 *   the calls as they stand was rejected, which applies every step held at each step told.
 * - **A step dropped leaves what it did with the step held before it** (`Step.lost`,
 *   calls-held.ts), or with the state before them all where none is: each call running, where it
 *   stands, what its variables hold. So the stack at a step held is that state with every step
 *   up to it applied, whatever was dropped between them, and the present is all of them applied.
 *   What dropped steps wrote under a statement still held is told of it once per variable, as it
 *   last stood.
 * - **The state at a step is found by applying the steps up to it,** on from the step last asked
 *   where that one is before it and still held (`#stood`, its futures' causes said at each
 *   asking, `#settle`): a page steps a line at a time, and
 *   each read went through the window from its start, tens of thousands of steps for one. Keeping
 *   a state per step was rejected: a window's worth of copies, for a read a page makes once per
 *   step it shows.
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
} from './calls-held.ts';
import { lose, lostEvents } from './calls-lost.ts';
import { type CausesKept, FutureCauses } from './future-causes.ts';
import { advanced, copiedStep, type Step, type ToldAt } from './step-held.ts';
import { inOrder, StepWindow } from './step-window.ts';
import { type StepRead, stepsRead } from './steps-read.ts';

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

/**
 * Whether the function numbered so in the build that runs is a library's, by its path
 * (foundation/language/names/code-owner.ts).
 */
export type IsLibrary = (called: number) => boolean;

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

const toldAt = ({ at }: Step): number => at;

export class StreamSteps {
  /** The steps held of the author's frames, and of every other's (the banner). */
  readonly #authors: StepWindow<Step>;
  readonly #others: StepWindow<Step>;
  /** The frames running that are calls of the author's code. */
  #authored = new Set<number>();
  /** The number of the next step. */
  #next = 0;
  /** How many events were told, `restored` ones among them. */
  #told = 0;
  /** How the calls stood before the oldest step held. */
  #before: Frames = new Map();
  /** The step last asked the calls at, and the calls as it began: where the next read goes on from. */
  #stood: { readonly step: Step; readonly frames: Frames } | undefined;
  /** What the stream is told by while nothing more is told of it (`standing`). */
  #standing: object | undefined;
  readonly #causes: FutureCauses;
  readonly #isLibrary: IsLibrary;

  /** A stream keeping the last steps `kept` says, of calls `isLibrary` tells apart. */
  constructor(kept: StepsKept, isLibrary: IsLibrary) {
    this.#isLibrary = isLibrary;
    this.#authors = new StepWindow(kept.authors);
    this.#others = new StepWindow(kept.others);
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
      authorsFrom: this.#authors.from,
      othersFrom: this.#others.from,
    };
  }

  /**
   * The stream as it stands, as a key: the same object until it is told more, so what is derived of
   * its steps is kept by it (foundation/structures/memo) and let go of with it.
   */
  get standing(): object {
    this.#standing ??= {};
    return this.#standing;
  }

  /**
   * The number of the newest step held that was told among the stream's first `events` events:
   * where the stream stood then (runtime `LogRecord.recorded`); none where it holds no such step.
   */
  stepToldBy(events: number): number | undefined {
    const told = this.#windows().map((window) => window.newestBy(toldAt, events - 1)?.step ?? -1);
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
      authorsFrom: this.#authors.from,
      othersFrom: this.#others.from,
      causes: this.#causes.kept,
    };
  }

  /** Stands as `state` says, a stream of its size's: whatever it held is dropped. */
  stands(state: StreamState): void {
    this.#standing = undefined;
    const { authors, others, next, told, before, authorsFrom, othersFrom, causes } = state;
    this.#authors.hold({ steps: authors.map(copiedStep), from: authorsFrom });
    this.#others.hold({ steps: others.map(copiedStep), from: othersFrom });
    this.#next = next;
    this.#told = told;
    this.#before = copied(before);
    this.#causes.stands(causes);
    this.#rewritten();
  }

  /** The steps held were replaced, not added to: nothing read of them before holds. */
  #rewritten(): void {
    this.#stood = undefined;
    this.#authored = new Set(
      [...this.#now().values()]
        .filter((held) => !this.#isLibrary(held.function))
        .map(({ frame }) => frame),
    );
  }

  #windows(): readonly StepWindow<Step>[] {
    return [this.#authors, this.#others];
  }

  /** The steps held numbered above `step`, in the order told; all of them with none said. */
  #steps(step = -1): Iterable<Step> {
    return inOrder(this.#authors.after(step), this.#others.after(step));
  }

  #oldest(): Step | undefined {
    const [authors, others] = [this.#authors.oldest, this.#others.oldest];
    return authors !== undefined && (others === undefined || authors.step < others.step)
      ? authors
      : others;
  }

  #newest(): Step | undefined {
    return this.#upTo(this.#next);
  }

  /** The newest step held numbered `step` or below. */
  #upTo(step: number): Step | undefined {
    const [authors, others] = [this.#authors.upTo(step), this.#others.upTo(step)];
    return authors !== undefined && (others === undefined || authors.step > others.step)
      ? authors
      : others;
  }

  /** The step numbered `step`, where it is held. */
  #numbered(step: number): Step | undefined {
    const held = this.#upTo(step);
    return held?.step === step ? held : undefined;
  }

  /** What the frame `frame`'s future is of, where its code said. */
  causeOf(frame: number): WaitCause | undefined {
    return this.#causes.of(frame);
  }

  /** Keeps `told`, the stream's next. */
  heard(told: RecordEvent): void {
    this.#standing = undefined;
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
    const left = this.#windowOf(event).push({
      step: this.#next,
      event,
      at,
      following: [],
      lost: undefined,
    });
    this.#next += 1;
    if (left !== undefined) {
      // Its window's oldest: whatever is held before it is the other window's.
      this.#leaves(left, this.#upTo(left.step));
    }
  }

  /** `told` follows the newest step held, or what steps dropped after it did; with none, the state before. */
  #follows(told: ToldAt<Following>): void {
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
    const authored = kind === 'call' ? !this.#isLibrary(event.function) : this.#authored.has(frame);
    if (kind === 'call' && authored) {
      this.#authored.add(frame);
    } else if (kind === 'return' || kind === 'unwound') {
      this.#authored.delete(frame);
    }
    return authored ? this.#authors : this.#others;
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
    for (const window of this.#windows()) {
      window.hold({
        steps: past ? [] : window.steps.filter(({ at }) => at < kept),
        from: past ? this.#next : window.from,
      });
    }
    if (past) {
      for (const step of standing) {
        this.#leaves(step, undefined);
      }
      for (const frame of this.#before.values()) {
        frame.at = undefined;
        frame.wrote = undefined;
        frame.variables.clear();
      }
    }
    this.#rewritten();
  }

  /**
   * How the calls stand as the step `asked` begins: once the steps held up to it are applied, with
   * what followed each before it and what steps dropped between them did. What followed `asked`,
   * the writes of the line it is, is not there yet; a frame it ends stays. Its holder's own, good
   * until the next asked: read on from where the last asked stood (the banner).
   */
  #at(asked: Step): Frames {
    const stood = this.#stood;
    // A step that left the stream took what was told after it along, into a step before it.
    const from =
      stood !== undefined &&
      stood.step.step <= asked.step &&
      this.#numbered(stood.step.step) === stood.step
        ? stood
        : undefined;
    const frames = from?.frames ?? copied(this.#before);
    advanced(frames, from?.step, this.#steps(from?.step.step), asked);
    this.#settle(frames);
    this.#stood = { step: asked, frames };
    return frames;
  }

  /**
   * Each value of `frames` says what its futures are of as known now: the calls last asked outlive
   * the steps they were read of, and the causes kept of calls that ended are the last of them
   * only (future-causes.ts).
   */
  #settle(frames: Frames): void {
    for (const { variables } of frames.values()) {
      for (const [variable, value] of variables) {
        variables.set(variable, this.#causes.known(value));
      }
    }
  }

  /** Every frame running now, with the function it is a call of. */
  running(): readonly Pick<FrameHeld, 'frame' | 'function'>[] {
    return [...this.#now().values()];
  }

  /** How the calls stand now, every step held applied: its asker's own. */
  #now(): Frames {
    const frames = copied(this.#before);
    advanced(frames, undefined, this.#steps(), undefined);
    return frames;
  }

  /**
   * The calls held whose code said what their futures are of (`causeOf`), whenever it did, each
   * with its step, in the order called: what the stream's lines began, where the run knows.
   */
  *begun(from = 0): Iterable<{ readonly step: number; readonly of: WaitCause }> {
    for (const { step, event } of this.#steps(from - 1)) {
      const of = event.kind === 'call' ? this.#causes.of(event.frame) : undefined;
      if (of !== undefined) {
        yield { step, of };
      }
    }
  }

  /**
   * The steps numbered `from` to `to`, both among them, that are held; each statement with what it
   * wrote and the step that ended it (steps-read.ts).
   */
  read(from: number, to: number): readonly StepRead[] {
    return stepsRead(this.#steps(), this.#before, from, to);
  }

  /**
   * The stack at the step numbered `step`, innermost first: the frame the step is of, or `from`
   * where it was running, then each that called it, as they stood as it began, what it wrote not there yet; none for a step not
   * held. A frame the step ends is still its innermost. Each value says what its futures are of
   * as known now, so a holder may keep it past the step's drop, the stream forgetting those once
   * their calls ended and left it.
   */
  stackAt(step: number, from?: number): readonly FrameHeld[] | undefined {
    const asked = this.#numbered(step);
    if (asked === undefined) {
      return undefined;
    }
    const frames = this.#at(asked);
    const { frame } = asked.event;
    return chainFrom(frames, from !== undefined && frames.has(from) ? from : frame);
  }

  /**
   * The stack of the running frame `frame` as it stands now, innermost first: itself, then each
   * that called it; none for a frame that runs no more. Kept whatever steps were dropped.
   */
  stackOf(frame: number): readonly FrameHeld[] | undefined {
    return chainFrom(this.#now(), frame);
  }
}
