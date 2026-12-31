/**
 * A run's stretches, read off its moments (docs/arch/playground.md, The run): a stream runs from
 * what set it going (it began, was called, was answered) to where it stopped (it awaited,
 * returned, failed), and its commit follows. The session tells moments alone; a stretch is derived
 * here, once, for the session's steps and the page's timeline, position and lists alike.
 *
 * - **A stretch owns the steps its stream ran in it:** those after the stream's stop before, up
 *   to its own stop's. What set it going stands at the step of the stop before, and owns none.
 * - **In the order they began:** a stretch's place is its first moment's.
 * - **Who owns a step is searched in one place** (`ownerOf`), over the steps each stop owns. A step
 *   past its stream's last stop has no owner yet: it is of the present, and each caller says what
 *   it does with that.
 * - **Derived once for its moments,** which are never changed once told: a list of them is its own
 *   key, for the stretches and for the steps they own.
 */

import { lastIndexAtMost } from '../../foundation/structures/collections/sorted.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import type { EventOf } from '../protocol/page-events.ts';

export type Moment = EventOf<'moment'>;

/** The last of `moments` that is `stream`'s, among those numbered `upTo` at most; none with nothing told of it by then. */
export const lastMomentOf = (
  moments: readonly Moment[],
  stream: string,
  upTo: number = moments.length - 1,
): Moment | undefined => moments.findLast((each) => each.stream === stream && each.moment <= upTo);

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

const stretchesMade = new WeakMap<readonly Moment[], readonly Stretch[]>();

/** The stretches `moments` make, in the order they began. */
export const stretchesOf = (moments: readonly Moment[]): readonly Stretch[] =>
  memo(stretchesMade, moments, () => stretchesIn(moments));

function stretchesIn(moments: readonly Moment[]): readonly Stretch[] {
  /** Where each stream's latest stretch is in `all`. */
  const latest = new Map<string, number>();
  const all: Stretch[] = [];
  for (const moment of moments) {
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

/** What a stop owns: its stretch, and the steps of its stream that led to it. */
interface Owned extends Steps {
  readonly stretch: Stretch;
}

/** What the stops of `stretches` own, by stream, in the order of their steps: none for a stop that owns none. */
function ownedIn(stretches: readonly Stretch[]): ReadonlyMap<string, readonly Owned[]> {
  const byStream = new Map<string, Owned[]>();
  /** The step each stream's next stretch begins at: the one after its stop before. */
  const next = new Map<string, number>();
  for (const stretch of stretches) {
    const { stream, stop } = stretch;
    const from = next.get(stream) ?? 0;
    const to = stop?.step;
    if (to !== undefined) {
      // Of the stop before by order, never by step: a stop at the step of the one before owns none.
      next.set(stream, to + 1);
      if (from <= to) {
        const its = byStream.get(stream) ?? [];
        byStream.set(stream, its);
        its.push({ stretch, from, to });
      }
    }
  }
  return byStream;
}

const ownedMade = new WeakMap<readonly Stretch[], ReadonlyMap<string, readonly Owned[]>>();

const ownedBy = (stretches: readonly Stretch[]) =>
  memo(ownedMade, stretches, () => ownedIn(stretches));

/** What owns the step `step` of `stream` among `stretches`; none for a step with no owner yet. */
function owning(stretches: readonly Stretch[], stream: string, step: number): Owned | undefined {
  const owned = ownedBy(stretches).get(stream) ?? [];
  // The first whose last step is at least it: they are apart, and in order.
  return owned[lastIndexAtMost(owned, ({ to }) => to, step - 1) + 1];
}

/**
 * The moment that owns the step `step` of `stream`: the stop of the stretch that ran it, the first
 * of its stream at or after that step. None for a step no stop was told after (the banner).
 */
export const ownerOf = (
  moments: readonly Moment[],
  stream: string,
  step: number,
): Moment | undefined => owning(stretchesOf(moments), stream, step)?.stretch.stop;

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
  const owner = owning(stretches, stretch.stream, to);
  return owner?.stretch === stretch ? { from: owner.from, to } : undefined;
}

const stepsOwnedMade = new WeakMap<readonly Stretch[], ReadonlyMap<Stretch, Steps>>();

/** The steps the stop of each of `stretches` owns: those leading to it; none for one that owns none. */
export const stepsOwned = (stretches: readonly Stretch[]): ReadonlyMap<Stretch, Steps> =>
  memo(
    stepsOwnedMade,
    stretches,
    () =>
      new Map(
        [...ownedBy(stretches).values()].flatMap((owned) =>
          owned.map(({ stretch, from, to }) => [stretch, { from, to }] as const),
        ),
      ),
  );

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
