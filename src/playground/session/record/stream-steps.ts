/**
 * One stream of the statement record, as a session keeps it (docs/work/playground/contracts.md §4;
 * design.md §2.4): the last steps a start's or a context's runs told, up to a size, and how its
 * calls stood before the first of them.
 *
 * - **A step is a call beginning, a statement, or a frame ending,** numbered from 0 for the
 *   stream's life. What follows a step until the next (a variable written, what a future is of) is
 *   kept with it, in the order told: a call's result is written after the call returned, so a
 *   write belongs to the moment it was told at, never to the statement that began it.
 * - **A ring:** past its size the oldest step is folded into the state before the window (each
 *   call running, where it stands, what its variables hold) and dropped. So the present is always
 *   that state with the window applied, whatever was dropped, and a step keeps its number.
 * - **The state at a step is found by applying the window up to it.** Keeping a state per step was
 *   rejected: a window's worth of copies, for a read a page makes once per step it shows. The
 *   present alone is kept beside it, as each event is heard, since each commit asks where its
 *   context stands.
 * - **`restored` drops what never happened** (runtime/run/compiled/recording/events.ts): the steps
 *   told since the event it names, and what followed the last one standing. One naming an event
 *   already folded away leaves no state to go back to: the window empties, the calls stay as known
 *   with nothing said of where they stand or what they hold, and the stream says steps were dropped.
 * - **What a future is of outlives its call:** a variable holds the future a library call gave long
 *   after that call ended. Each cause is kept by its frame while the frame's end is in the window:
 *   a value told while the call ran takes the cause with it as it is folded into the state before
 *   the window, which it is before that end, and one told after the call ended takes it as it is
 *   heard, the cause being final then. Rejected: every cause kept for the stream's life, which
 *   grows with the run where the window was to bound it.
 * - Events as the run tells them: turning them into what a page reads is shown-values.ts's.
 */

import type { RecordEvent, Shown } from '../../../runtime/run/compiled/recording/events.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';

type EventOf<Kind extends RecordEvent['kind']> = Extract<RecordEvent, { readonly kind: Kind }>;

/** An event that is a step. */
export type StepEvent = EventOf<'call' | 'statement' | 'return' | 'unwound'>;

/** What is told between two steps. */
type Following = EventOf<'set' | 'of'>;

/** Where an event stands among all its stream was told, `restored` ones counted. */
interface Told<Event> {
  readonly event: Event;
  readonly at: number;
}

interface Step extends Told<StepEvent> {
  readonly following: Told<Following>[];
}

/** What a frame's future is of, where that was told, and where the frame's end was, once it ended. */
interface Cause {
  readonly of: WaitCause;
  readonly at: number;
  endedAt: number | undefined;
}

/** `value`, each future in it that names a frame saying what `causeOf` gives for that frame. */
function withCauses(value: Shown, causeOf: (frame: number) => WaitCause | undefined): Shown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  const within = (each: Shown) => withCauses(each, causeOf);
  switch (value.kind) {
    case 'future': {
      const of = value.of ?? (value.frame === undefined ? undefined : causeOf(value.frame));
      return of === undefined ? value : { ...value, of };
    }
    case 'array':
    case 'tuple':
      return { ...value, items: value.items.map(within) };
    case 'struct':
    case 'variant':
      return { ...value, fields: value.fields.map(within) };
    case 'map':
      return {
        ...value,
        entries: value.entries.map(([key, held]) => [within(key), within(held)] as const),
      };
    case 'shared':
      return { ...value, value: within(value.value) };
    default:
      return value;
  }
}

/** A call running, as it stands at some step. */
export interface FrameHeld {
  readonly frame: number;
  readonly function: number;
  readonly parent: number | undefined;
  readonly library: boolean;
  /** The instruction of the statement it stands at; none before its first. */
  at: number | undefined;
  /** The number of its last step: its call, or the statement it stands at. */
  last: number;
  /** What each variable holds, by its position among its function's. */
  readonly variables: Map<number, Shown>;
}

/** The calls running, by frame: each its holder's own, changed as events are applied. */
type Frames = Map<number, FrameHeld>;

/** A copy of `frames` its holder may change. */
const copied = (frames: Frames): Frames =>
  new Map(
    [...frames].map(([frame, held]) => [frame, { ...held, variables: new Map(held.variables) }]),
  );

/** Applies the step numbered `step`, `event`, to `frames`; a frame it ends stays where `ending` says so. */
function applyStep(
  frames: Frames,
  step: number,
  event: StepEvent,
  ending: 'leaves' | 'stays',
): void {
  const held = frames.get(event.frame);
  if (event.kind === 'call') {
    const { frame, function: called, parent, library } = event;
    frames.set(frame, {
      frame,
      function: called,
      parent,
      library,
      at: undefined,
      last: step,
      variables: new Map(),
    });
  } else if (event.kind === 'statement') {
    if (held !== undefined) {
      held.at = event.at;
      held.last = step;
    }
  } else if (ending === 'leaves') {
    frames.delete(event.frame);
  }
}

/** Applies what followed a step, `event`, to `frames`. */
function applyFollowing(frames: Frames, event: Following): void {
  if (event.kind === 'set') {
    frames.get(event.frame)?.variables.set(event.variable, event.value);
  }
}

/**
 * A step as read: its number, the function its frame is a call of (none for a frame whose call
 * the stream lost), and what the statement it is wrote, in the order written.
 */
export interface StepRead {
  readonly step: number;
  readonly event: StepEvent;
  readonly function: number | undefined;
  readonly changed: readonly EventOf<'set'>[];
}

export class StreamSteps {
  readonly #size: number;
  #steps: Step[] = [];
  /** The number of the window's first step. */
  #first = 0;
  /** How many events were told, `restored` ones among them. */
  #told = 0;
  /** How the calls stood before the window's first step, and how they stand now. */
  readonly #before: Frames = new Map();
  #now: Frames = new Map();
  /** Whether a step ever left the window. */
  #dropped = false;
  readonly #causes = new Map<number, Cause>();

  /** A stream keeping its last `size` steps. */
  constructor(size: number) {
    this.#size = size;
  }

  /** The numbers of the steps held, `last` below `first` with none; whether earlier ones were dropped. */
  get span(): { readonly first: number; readonly last: number; readonly dropped: boolean } {
    return {
      first: this.#first,
      last: this.#first + this.#steps.length - 1,
      dropped: this.#dropped,
    };
  }

  /** What the frame `frame`'s future is of, where its code said. */
  causeOf(frame: number): WaitCause | undefined {
    return this.#causes.get(frame)?.of;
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
    const event = this.#withEndedCauses(told);
    switch (event.kind) {
      case 'set':
      case 'of': {
        if (event.kind === 'of') {
          this.#causes.set(event.frame, { of: event.of, at, endedAt: undefined });
        }
        applyFollowing(this.#now, event);
        const last = this.#steps.at(-1);
        if (last === undefined) {
          this.#fold(event);
        } else {
          last.following.push({ event, at });
        }
        return;
      }
      default: {
        const cause = event.kind === 'call' ? undefined : this.#causes.get(event.frame);
        if (cause !== undefined && event.kind !== 'statement') {
          cause.endedAt = at;
        }
        applyStep(this.#now, this.#first + this.#steps.length, event, 'leaves');
        this.#steps.push({ event, at, following: [] });
        if (this.#steps.length > this.#size) {
          this.#drop();
        }
      }
    }
  }

  /** `event`, each value it tells saying what its futures of calls that ended are of (the banner). */
  #withEndedCauses<Event extends StepEvent | Following>(event: Event): Event {
    const ended = [...this.#causes.values()].some(({ endedAt }) => endedAt !== undefined);
    if (!ended || event.kind === 'of' || event.kind === 'statement' || event.kind === 'unwound') {
      return event;
    }
    const settled = (value: Shown) =>
      withCauses(value, (frame) => {
        const cause = this.#causes.get(frame);
        return cause?.endedAt === undefined ? undefined : cause.of;
      });
    if (event.kind === 'call') {
      return { ...event, inputs: event.inputs?.map(settled) };
    }
    return { ...event, value: settled(event.value) };
  }

  /** The calls running now, in the order they began. */
  get running(): readonly FrameHeld[] {
    return [...this.#now.values()];
  }

  /** The oldest step leaves the window, folded into the state before it. */
  #drop(): void {
    const oldest = this.#steps.shift();
    if (oldest === undefined) {
      return;
    }
    applyStep(this.#before, this.#first, oldest.event, 'leaves');
    this.#first += 1;
    this.#dropped = true;
    for (const { event } of oldest.following) {
      this.#fold(event);
    }
    if (oldest.event.kind === 'return' || oldest.event.kind === 'unwound') {
      this.#causes.delete(oldest.event.frame);
    }
  }

  /** `event` into the state before the window: a value written takes its future's cause with it. */
  #fold(event: Following): void {
    const folded =
      event.kind === 'set' && this.#causes.size > 0
        ? { ...event, value: withCauses(event.value, (frame) => this.causeOf(frame)) }
        : event;
    applyFollowing(this.#before, folded);
  }

  /** Only the first `kept` events told stand. */
  #restored(kept: number): void {
    for (const [frame, cause] of this.#causes) {
      if (cause.at >= kept) {
        this.#causes.delete(frame);
      } else if ((cause.endedAt ?? 0) >= kept) {
        cause.endedAt = undefined;
      }
    }
    const standing = this.#steps.filter(({ at }) => at < kept);
    const horizon = this.#steps[0]?.at ?? this.#told - 1;
    this.#steps = standing;
    const last = standing.at(-1);
    if (last !== undefined) {
      last.following.splice(0, last.following.length, ...last.following.filter((f) => f.at < kept));
    } else if (kept < horizon) {
      // What was folded away went past `kept`: where the calls stood then is not known any more.
      this.#dropped = true;
      for (const held of this.#before.values()) {
        held.at = undefined;
        held.variables.clear();
      }
    }
    this.#now = this.#at(this.#steps.length - 1, 'leaves');
  }

  /**
   * How the calls stand once the window's steps up to the one at `index` are applied, with what
   * followed each; a frame that last one ends stays where `ending` says so.
   */
  #at(index: number, ending: 'leaves' | 'stays'): Frames {
    const frames = copied(this.#before);
    for (const [each, { event, following }] of this.#steps.slice(0, index + 1).entries()) {
      applyStep(frames, this.#first + each, event, each === index ? ending : 'leaves');
      for (const after of following) {
        applyFollowing(frames, after.event);
      }
    }
    return frames;
  }

  /**
   * The steps numbered `from` to `to`, both among them, that are held; each statement with what it
   * wrote: what its frame wrote from it to that frame's next statement, calls it made between them
   * included.
   */
  read(from: number, to: number): readonly StepRead[] {
    const start = Math.max(from, this.#first) - this.#first;
    const end = Math.min(to - this.#first, this.#steps.length - 1);
    const read: (StepRead & { readonly changed: EventOf<'set'>[] })[] = [];
    /** By frame: the function it is a call of. */
    const called = new Map([...this.#before].map(([frame, held]) => [frame, held.function]));
    /** By frame: the statement of the stretch it stands at, which its writes are of. */
    const open = new Map<number, EventOf<'set'>[]>();
    for (const [index, { event, following }] of this.#steps.entries()) {
      if (index > end && open.size === 0) {
        break;
      }
      if (event.kind === 'call') {
        called.set(event.frame, event.function);
      } else {
        open.delete(event.frame);
      }
      if (index >= start && index <= end) {
        const changed: EventOf<'set'>[] = [];
        read.push({ step: this.#first + index, event, function: called.get(event.frame), changed });
        if (event.kind === 'statement') {
          open.set(event.frame, changed);
        }
      }
      for (const { event: after } of following) {
        if (after.kind === 'set') {
          open.get(after.frame)?.push(after);
        }
      }
    }
    return read;
  }

  /**
   * The stack at the step numbered `step`, innermost first: the frame the step is of, then each
   * that called it, as they stood once everything told before the next step was; none for a step
   * not held. A frame the step ends is still its innermost.
   */
  stackAt(step: number): readonly FrameHeld[] | undefined {
    const index = step - this.#first;
    const asked = this.#steps[index];
    if (asked === undefined) {
      return undefined;
    }
    const frames = this.#at(index, 'stays');
    const stack: FrameHeld[] = [];
    let frame = frames.get(asked.event.frame);
    while (frame !== undefined && !stack.includes(frame)) {
      stack.push(frame);
      frame = frame.parent === undefined ? undefined : frames.get(frame.parent);
    }
    return stack;
  }
}
