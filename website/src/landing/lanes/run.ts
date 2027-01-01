/**
 * A run as the playground's timeline draws one, for a still picture of it: a lane per call, what
 * each did over time, and the calls between them. Times are in units of the run's own `length`, so
 * a picture is written in whole numbers whatever its width.
 */

/** A stretch of a lane: it runs, it waits, it undoes a finished step, or the call is alive. */
export type SegmentKind = 'runs' | 'waits' | 'undoes' | 'lives';

/** A moment of a lane: a save, a question to the outside, and how a call ended. */
export type MarkKind = 'saved' | 'asked' | 'done' | 'failed' | 'undone' | 'withdrawn';

export interface Lane {
  readonly name: string;
  /** How deep under the first lane its call is, which indents its name. */
  readonly depth: number;
  readonly segments: readonly (readonly [kind: SegmentKind, from: number, to: number])[];
  readonly marks: readonly (readonly [kind: MarkKind, at: number])[];
  /** Words beside the lane. */
  readonly note?: readonly [at: number, text: string];
}

/** A line between two lanes, by their rows: a call made, or its answer coming back. */
export type Crossing = readonly [caller: number, called: number, from: number, to: number];

export interface Run {
  readonly length: number;
  readonly ticks: readonly (readonly [at: number, label: string])[];
  readonly lanes: readonly Lane[];
  readonly calls: readonly Crossing[];
  readonly returns: readonly Crossing[];
  /** Where the run stands: what follows is drawn faint. Without it, the whole run is past. */
  readonly now?: number;
}

export const lane = (
  name: string,
  depth: number,
  segments: Lane['segments'],
  marks: Lane['marks'],
): Lane => ({ name, depth, segments, marks });
