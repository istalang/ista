/**
 * What a page asks of a stream's statement record and is answered with
 * (docs/arch/playground.md, The record): a stretch of steps, and the stack with
 * each frame's named values at one step.
 *
 * - **A stream is a start's or a context's** (`streamOf`, ran-by.ts), named in the `record` event
 *   and in both commands.
 * - **A step is a call beginning, a statement, or a frame ending,** numbered in its stream from 0
 *   and keeping its number when earlier ones are dropped, with what a page can't derive resolved:
 *   a function's name and a statement's line, which the build's names hold
 *   (build/record-names.ts). What a statement changed is told with it.
 * - **A value is the record's own** (`Shown`, runtime/observer/record.ts) as JSON
 *   carries it, its names resolved: a whole number as its digits, since JSON's number is a float;
 *   a struct's type and fields by name; a future by what it is of, as the session knows it now
 *   and as a wait on it is told (awaited.ts): a context, a timer, or an external call by the
 *   number its `call` event has.
 * - Types alone: the session's record (session/record/) gives the answers.
 */

import type { SpecialFloat } from '../../../definition/values/values.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import type { Awaited } from '../awaited.ts';

/** A text past the record's size: its start, and how long it is. */
interface CutText {
  readonly kind: 'cutText';
  readonly start: string;
  readonly length: number;
}

/** A named part of a struct or of a variant; by its position where the build names none. */
export interface RecordedField {
  readonly name: string;
  readonly value: RecordedValue;
}

/**
 * A value as the record shows it: `null` the unit, a boolean, a text and a float as they are, and
 * each other by its kind. `length` and `size` say how many parts there are, not how many are
 * shown; `cut` stands for a part left out where its place is kept.
 */
export type RecordedValue =
  | null
  | boolean
  | string
  | number
  /** A float JSON has no number for. */
  | { readonly kind: 'float'; readonly special: SpecialFloat }
  | { readonly kind: 'int'; readonly text: string }
  /** A `Decimal`, by its literal's digits. */
  | { readonly kind: 'decimal'; readonly text: string }
  /** A `Time`, by its milliseconds: a person reads a date, never the std's struct of them. */
  | { readonly kind: 'time'; readonly at: number }
  /** An optional left empty: the `none` of a union of types. */
  | { readonly kind: 'none' }
  /** A whole number past the record's size: its sign, and how many digits, to within one. */
  | { readonly kind: 'cutInt'; readonly negative: boolean; readonly digits: number }
  | CutText
  /** A variable holding nothing yet. */
  | { readonly kind: 'absent' }
  | { readonly kind: 'cut' }
  | { readonly kind: 'array'; readonly items: readonly RecordedValue[]; readonly length: number }
  | {
      readonly kind: 'map';
      readonly entries: readonly (readonly [RecordedValue, RecordedValue])[];
      readonly size: number;
    }
  | { readonly kind: 'tuple'; readonly items: readonly RecordedValue[] }
  | { readonly kind: 'struct'; readonly type: string; readonly fields: readonly RecordedField[] }
  | {
      readonly kind: 'variant';
      readonly type: string;
      readonly variant: string;
      readonly fields: readonly RecordedField[];
    }
  | { readonly kind: 'function'; readonly name: string }
  | { readonly kind: 'future'; readonly id: number; readonly of: Awaited | undefined }
  /** A shared struct, by its identity, with what it holds. */
  | {
      readonly kind: 'shared';
      readonly id: number;
      readonly type: string;
      readonly value: RecordedValue;
    }
  /** A handle to a context, by the context's name. */
  | { readonly kind: 'instance'; readonly type: string; readonly name: string | CutText }
  /** Anything else, by its type. */
  | { readonly kind: 'object'; readonly id: number | undefined; readonly type: string | undefined };

/** One step of a stream's record, as a page steps through it. */
export type RecordedStep = {
  readonly step: number;
  readonly frame: number;
} /** A call began: a frame of the stack. */ & (
  | {
      readonly kind: 'call';
      readonly function: string;
      readonly parent: number | undefined;
      /**
       * Where its caller's code wrote it, where a step stands on it there
       * (history/steps/stands.ts); none for a call nobody wrote, and for one that is its
       * statement's own stand.
       */
      readonly site?: Site | undefined;
      /** What it was given; none for a frame told late, when they may have changed. */
      readonly inputs: readonly RecordedValue[] | undefined;
    }
  /** A statement began, with what it changed. */
  | {
      readonly kind: 'statement';
      readonly site: Site | undefined;
      readonly changed: readonly RecordedField[];
      /**
       * The step that ended it: the next of its frame that is no call, the frame's return or its
       * unwinding; none while it is open. A place shows what it changed only from there on.
       */
      readonly over?: number;
    }
  | { readonly kind: 'return'; readonly value: RecordedValue }
  /** The frame ended with no return: stopped, or left by a panic. */
  | { readonly kind: 'unwound' }
);

/**
 * The steps asked for that the stream still holds, in order: each says its number, and the numbers
 * have holes where steps were dropped, a library's between two of the person's as the reverse.
 */
export interface StepsAnswer {
  readonly steps: readonly RecordedStep[];
  /** The oldest step the stream still holds: a later one than asked where earlier ones were dropped. */
  readonly first: number;
}

/** A frame of the stack at a step: innermost first in `VariablesAnswer.stack`. */
export interface FrameShown {
  readonly frame: number;
  readonly function: string;
  /**
   * The line it stands on; none for one with no lines to tell (a host's function, a native of
   * the std's, code nobody wrote), and for one that has begun no line the record still holds.
   */
  readonly site: Site | undefined;
  /**
   * Some line waits for it to return, which a step out goes to: a stack may no more hold whose,
   * and one that holds a caller may hold one that waits for nothing (history/steps/stepping.ts).
   */
  readonly isWaitedFor?: true;
  readonly variables: readonly RecordedField[];
}

/** The call stack and each frame's named values at a step: the one asked, or the stream's last. */
export interface VariablesAnswer {
  readonly step: number;
  readonly stack: readonly FrameShown[];
}
