/**
 * The stretches of a run searched by track (docs/arch/playground.md, Stepping): a context's own
 * lines and its jobs' are one track (../protocol/ran-by.ts), so what steps within a context, and
 * what goes to another, asks for stretches by whose track their stream is on, never by one stream.
 */

import { type RanBy, ranOf, sameTrack, streamOf } from '../protocol/ran-by.ts';
import { momentsOf, type Stretch } from './stretches.ts';

/** Which stretches a search goes by: those of the streams `of` says, that `ran` says ran a line. */
interface Sought {
  readonly of: (stream: string) => boolean;
  /** A wait resumed on its line to wait again shows nothing new. */
  readonly ran: (stretch: Stretch) => boolean;
}

const isSought = ({ of, ran }: Sought, stretch: Stretch): boolean =>
  of(stretch.stream) && ran(stretch);

/** The first of `stretches` with a moment past the one numbered `after` that is `sought`; none where none is. */
export const nextStretch = (
  stretches: readonly Stretch[],
  after: number,
  sought: Sought,
): Stretch | undefined =>
  stretches.find(
    (stretch) =>
      momentsOf(stretch).some(({ moment }) => moment > after) && isSought(sought, stretch),
  );

/** The last of `stretches` with a moment before the one numbered `before` that is `sought`; none where none is. */
export const stretchBefore = (
  stretches: readonly Stretch[],
  before: number,
  sought: Sought,
): Stretch | undefined =>
  stretches.findLast(
    (stretch) =>
      momentsOf(stretch).some(({ moment }) => moment < before) && isSought(sought, stretch),
  );

/** Whether `stream` is of the track of `of` (protocol/ran-by.ts): its own, or a job's of its context. */
export const onTrack =
  (of: RanBy) =>
  (stream: string): boolean =>
    sameTrack(ranOf(stream), of);

/** Whether `stream` is of another track than `of`: another context's line to go to. */
export const ofAnotherTrack =
  (of: RanBy) =>
  (stream: string): boolean =>
    !onTrack(of)(stream);

/**
 * Whether `stream` is another stream of the track of `of`: a context's jobs beside its own code,
 * whose lines a step of it walks as one (the canvas, A job's work).
 */
export const besideOnTrack =
  (of: RanBy) =>
  (stream: string): boolean =>
    stream !== streamOf(of) && onTrack(of)(stream);
