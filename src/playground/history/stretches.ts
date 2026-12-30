/**
 * A run's stretches, read off its moments (docs/arch/playground.md, The run): a stream runs from
 * what set it going (it began, was called, was answered) to where it stopped (it awaited,
 * returned, failed), and its commit follows. The session tells moments alone; a stretch is derived
 * here, once, for the session's steps and the page's timeline, position and lists alike.
 *
 * - **A stretch owns the steps its stream ran in it:** those after the stream's stop before, up
 *   to its own stop's. What set it going stands at the step of the stop before, and owns none.
 * - **In the order they began:** a stretch's place is its first moment's.
 */

import type { EventOf } from '../protocol/page-events.ts';

export type Moment = EventOf<'moment'>;

type Kind = Moment['what']['kind'];

const going: ReadonlySet<Kind> = new Set(['began', 'called', 'answered']);

export interface Stretch {
  readonly stream: string;
  /** What set it going, in order; none where it is heard of by its stop alone. */
  readonly going: readonly Moment[];
  /** Where it stopped; none while it runs. */
  readonly stop: Moment | undefined;
  /** The commit that followed its stop. */
  readonly saved: Moment | undefined;
}

/** Every moment of `stretch`, in order. */
export const momentsOf = ({ going: began, stop, saved }: Stretch): readonly Moment[] => [
  ...began,
  ...(stop === undefined ? [] : [stop]),
  ...(saved === undefined ? [] : [saved]),
];

/** Whether a moment of `kind` belongs to `last`, its stream's latest stretch, or opens another. */
const extendsIt = (last: Stretch, kind: Kind): boolean =>
  last.saved === undefined && (kind === 'saved' || last.stop === undefined);

/** `stretch` with `moment` in its place. */
function withMoment(stretch: Stretch, moment: Moment): Stretch {
  if (going.has(moment.what.kind)) {
    return { ...stretch, going: [...stretch.going, moment] };
  }
  return moment.what.kind === 'saved'
    ? { ...stretch, saved: moment }
    : { ...stretch, stop: moment };
}

/** The stretches `moments` make, in the order they began. */
export function stretchesOf(moments: readonly Moment[]): readonly Stretch[] {
  /** Where each stream's latest stretch is in `all`. */
  const latest = new Map<string, number>();
  const all: Stretch[] = [];
  // A moment not heard yet leaves a hole in a list held by number.
  for (const moment of moments.filter((heard) => heard !== undefined)) {
    const { stream, what } = moment;
    const at = latest.get(stream);
    const last = at === undefined ? undefined : all[at];
    if (at !== undefined && last !== undefined && extendsIt(last, what.kind)) {
      all[at] = withMoment(last, moment);
    } else {
      // Begun by this moment, so pushed in the order the stretches began.
      latest.set(stream, all.length);
      all.push(withMoment({ stream, going: [], stop: undefined, saved: undefined }, moment));
    }
  }
  return all;
}

/** The stretch `moment` is of, among `stretches`. */
export function stretchOf(stretches: readonly Stretch[], moment: number): Stretch | undefined {
  return stretches.find((stretch) => momentsOf(stretch).some((its) => its.moment === moment));
}

/** Steps of a stream, the first and the last, both among them. */
export interface Steps {
  readonly from: number;
  readonly to: number;
}

/** The step each of `stretches` begins at: the one after the stop of its stream before it. */
function firstSteps(stretches: readonly Stretch[]): ReadonlyMap<Stretch, number> {
  const next = new Map<string, number>();
  const first = new Map<Stretch, number>();
  for (const stretch of stretches) {
    const { stream, stop } = stretch;
    first.set(stretch, next.get(stream) ?? 0);
    if (stop?.step !== undefined) {
      // Of the stop before by order, never by step: a stop at the step of the one before owns none.
      next.set(stream, stop.step + 1);
    }
  }
  return first;
}

/**
 * The steps of its stretch that lead to `moment`, its own the last: from the step after the stop
 * of its stream before it. None for a moment at no step, or at the step of the stop before.
 */
export function stepsLeadingTo(stretches: readonly Stretch[], moment: number): Steps | undefined {
  const stretch = stretchOf(stretches, moment);
  const to = stretch && momentsOf(stretch).find((its) => its.moment === moment)?.step;
  if (stretch === undefined || to === undefined) {
    return undefined;
  }
  const from = firstSteps(stretches).get(stretch) ?? 0;
  return from <= to ? { from, to } : undefined;
}

/** The steps the stop of each of `stretches` owns: those leading to it; none for one that owns none. */
export function stepsOwned(stretches: readonly Stretch[]): ReadonlyMap<Stretch, Steps> {
  const first = firstSteps(stretches);
  return new Map(
    stretches.flatMap((stretch) => {
      const from = first.get(stretch) ?? 0;
      const to = stretch.stop?.step;
      return to === undefined || from > to ? [] : [[stretch, { from, to }] as const];
    }),
  );
}

/**
 * The next of `stretches` past the moment numbered `after` that another stream than `stream` ran a
 * line in, as `ran` says of each: a wait resumed on its line to wait again shows nothing new. None
 * where none did.
 */
export const nextOfAnother = (
  stretches: readonly Stretch[],
  { stream, after }: { readonly stream: string; readonly after: number },
  ran: (stretch: Stretch) => boolean,
): Stretch | undefined =>
  stretches.find(
    (stretch) =>
      stretch.stream !== stream &&
      momentsOf(stretch).some(({ moment }) => moment > after) &&
      ran(stretch),
  );
