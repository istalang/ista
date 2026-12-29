/**
 * What a page asks of a stream's statement record and is answered with
 * (docs/work/playground/contracts.md §4; design.md §2.4): a stretch of steps, and the stack with
 * each frame's named values at one step.
 *
 * - **A step is one event of the record,** numbered in its stream from 0 and keeping its number
 *   when earlier ones are dropped, with what a page can't derive resolved: a function's name and a
 *   statement's line, which the build's debug information holds.
 * - **A value is as the record shows it** (`Shown`, runtime/run/compiled/recording/events.ts): cut
 *   at a size, a context, a call or a timer by reference. It is named here by its meaning alone
 *   until the session answers these, when the record's own type is named in its place.
 * - Types alone: the session's record (session/record/) gives the answers.
 */

import type { Site } from '../../runtime/instance-state.ts';

/** A value as the record shows it. */
export type RecordedValue = unknown;

/** One event of a stream's record, as a page steps through it. */
export type RecordedStep = {
  readonly step: number;
  readonly frame: number;
} /** A call began: a frame of the stack, `library` where it is no code of the person's. */ & (
  | {
      readonly kind: 'call';
      readonly function: string;
      readonly parent: number | undefined;
      readonly library: boolean;
      readonly inputs: readonly RecordedValue[] | undefined;
    }
  /** A statement of the person's code began, with what it changed. */
  | {
      readonly kind: 'statement';
      readonly site: Site;
      readonly changed: readonly { readonly name: string; readonly value: RecordedValue }[];
    }
  | { readonly kind: 'return'; readonly value: RecordedValue }
  /** The frame ended with no return: stopped, or left by a panic. */
  | { readonly kind: 'unwound' }
);

/** The steps asked for that the stream still holds, in order. */
export interface StepsAnswer {
  readonly steps: readonly RecordedStep[];
  /** The first step the stream still holds: a later one than asked where earlier ones were dropped. */
  readonly first: number;
}

/** A frame of the stack at a step: innermost first in `VariablesAnswer.stack`. */
export interface FrameShown {
  readonly frame: number;
  readonly function: string;
  readonly library: boolean;
  /** Where it stands; none for a library frame, which has no line of its own. */
  readonly site: Site | undefined;
  readonly variables: readonly { readonly name: string; readonly value: RecordedValue }[];
}

/** The call stack and each frame's named values at a step. */
export interface VariablesAnswer {
  readonly step: number;
  readonly stack: readonly FrameShown[];
}
