/**
 * A step in one stream of a track, as the run's steps read it (places-stepped.ts): where it
 * stood, where the rule of one stream lands it (../../../history/steps/stepping.ts), and what of
 * its stream it runs whole on the way; and what it looks for of the other streams of its track.
 */

import type { StoodOn, WayInStream } from '../../../history/steps/stepping.ts';
import type { Steps } from '../../../history/stretches.ts';
import type { StepAsked, StepForward } from '../../../protocol/page-commands.ts';

/** Standing on nothing: a stream that has begun no line. */
export const nowhere: StoodOn = { stand: undefined, after: -1, stack: [] };

/** A step asked in the way `Way`. */
export type InStream<Way extends WayInStream> = StepAsked & { readonly way: Way };

/** A step in one stream of a track: where it stood, and the step of that stream it landed on. */
export interface OwnStep<Way extends WayInStream = WayInStream> {
  readonly way: Way;
  readonly stream: string;
  readonly standing: StoodOn;
  readonly landed: number | undefined;
}

/** The last step a stand runs whole, a step over it landing on the step `landed`: all there is where it lands on none. */
export const wholeTo = (landed: number | undefined): number =>
  (landed ?? Number.POSITIVE_INFINITY) - 1;

/**
 * What `way` runs whole of its own stream, from `standing` to the step `landed` on: the line
 * stood on and all it calls. Into runs nothing whole.
 */
export function ranWhole(
  way: StepForward,
  standing: StoodOn,
  landed: number | undefined,
): Steps | undefined {
  const stood = standing.stand?.step ?? 0;
  return way === 'into' ? undefined : { from: stood, to: wholeTo(landed) };
}

/** A stand another stream began, as a step looks for one. */
export interface StandSought extends Pick<StepAsked, 'paths'> {
  readonly of: (stream: string) => boolean;
  /** The moment it is sought past, or with `back` before. */
  readonly moment: number;
  readonly back?: boolean;
}
