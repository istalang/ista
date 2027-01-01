/**
 * The record a recording build's run tells of itself (docs/arch/runtime.md, "The record"): the
 * events of one stream, and how a value stands in them.
 *
 * - **One stream per run identity:** an instance's durable runs, or its live one. An activation
 *   serves a context's jobs in a live run of the same name, so the name alone would mix two.
 * - **A frame is a call running:** numbered in its stream as it is told, a `call` naming the frame
 *   that made it. A call's stack is its chain of `parent`s. Its position is a function and an
 *   instruction, which the program's debug information turns into a name and a line.
 * - **Told as it happens,** in order. A `set` follows the `statement` that wrote it; what a
 *   statement changed is the `set`s between it and its frame's next one, which whoever folds the
 *   stream reads against what each variable held, a write of the same value being told too.
 * - **A frame may end with no `return`:** stopped as its call was disposed, or left by a panic,
 *   which `unwound` says of it and of every frame it called that had not returned.
 * - **`restored` is a durable stream's alone:** its instance commits, and a run read back from the
 *   last commit goes on from there, so what was told since that commit never happened. The event
 *   says how many of the stream's events stand, itself the next one. An event marking each commit
 *   was rejected: whoever keeps the stream would search it backwards for what the teller knows.
 * - **What a value refers to is in the record, never in a name of the library's:** a future the run
 *   knows the matter of says so (`of`, what a wait on it would be told as: waits.ts
 *   `WaitCause`, a timer, an instance, a host extern's call); a library async call given such a future, itself among
 *   its inputs, gives one carrying the same matter, its source's, whatever else the call waits on
 *   (the library wrapping a native's future; one given several in a collection carries none); and
 *   a frame that is not code of the program's own packages (the std's, an extern's, one lowering
 *   built) says what each such future made inside it is of (`of`,
 *   the event), so a future carrying `frame` leads to a context with no library function known.
 * - Shared by the run that tells and whoever listens.
 */

import { type Handlers, handlerOf } from '../../foundation/structures/kind-table.ts';
import type { WaitCause } from './waits.ts';

/** A text past the size: its start, and how long it is. */
export interface CutText {
  readonly kind: 'text';
  readonly start: string;
  readonly length: number;
}

/**
 * A value as the record holds it: a plain value as it is; a composite by its parts, cut where it
 * passes a size (`run/compiled/recording/shown.ts`), so `length` and `size` say how many there
 * are, not how many are shown, and `cut` stands for a part left out where its place must be kept;
 * what has an identity by its id, never a copy: a future with what it is of and, for an async
 * call's, that call's frame.
 */
export type Shown =
  | null
  | boolean
  | string
  | bigint
  | number
  | { readonly kind: 'absent' }
  | { readonly kind: 'cut' }
  | CutText
  /** A whole number past the size: its sign, and how many digits it has, to within one. */
  | { readonly kind: 'integer'; readonly negative: boolean; readonly digits: number }
  | { readonly kind: 'array'; readonly items: readonly Shown[]; readonly length: number }
  | {
      readonly kind: 'map';
      readonly entries: readonly (readonly [Shown, Shown])[];
      readonly size: number;
    }
  | { readonly kind: 'tuple'; readonly items: readonly Shown[] }
  | { readonly kind: 'struct'; readonly type: number; readonly fields: readonly Shown[] }
  | {
      readonly kind: 'variant';
      readonly type: number;
      readonly variant: number;
      readonly fields: readonly Shown[];
    }
  | { readonly kind: 'function'; readonly function: number }
  | {
      readonly kind: 'future';
      readonly id: number;
      readonly of?: WaitCause;
      readonly frame?: number;
    }
  | { readonly kind: 'shared'; readonly id: number; readonly type: number; readonly value: Shown }
  /** A handle to an instance (`spawn`'s), by the instance's name. */
  | { readonly kind: 'instance'; readonly type: number; readonly name: string | CutText }
  /**
   * Anything else, by its identity or its type; an extern value with what it holds where that is
   * plain data (a `Decimal`'s units and scale), which whoever knows the type reads.
   */
  | {
      readonly kind: 'object';
      readonly id?: number;
      readonly type?: number;
      readonly payload?: Shown;
    };

/** A shown value told by its kind: any but the ones a JavaScript value says itself. */
export type ShownByKind = Exclude<Shown, null | boolean | string | bigint | number>;

export type RecordEvent =
  /**
   * `frame` begins, a call of `function` made by `parent`'s code. `inputs` are what it was given,
   * absent of a frame told late, as code told by statement first ran beneath it, when they may
   * have changed. `at` is the instruction of `parent`'s function that wrote the call, where its
   * author wrote one there: none for a call the language made, nor for one told late.
   */
  | {
      readonly kind: 'call';
      readonly frame: number;
      readonly function: number;
      readonly parent?: number;
      readonly at?: number;
      readonly inputs?: readonly Shown[];
    }
  /** The statement at instruction `at` of `frame`'s function begins. */
  | { readonly kind: 'statement'; readonly frame: number; readonly at: number }
  /** `frame`'s variable `variable`, by its position in its function's variables, holds `value`. */
  | {
      readonly kind: 'set';
      readonly frame: number;
      readonly variable: number;
      readonly value: Shown;
    }
  | { readonly kind: 'return'; readonly frame: number; readonly value: Shown }
  | { readonly kind: 'unwound'; readonly frame: number }
  /** Code running in `frame`, none of the program's own packages, made a future `of` this. */
  | { readonly kind: 'of'; readonly frame: number; readonly of: WaitCause }
  | { readonly kind: 'restored'; readonly kept: number };

// The values a shown value holds, for whoever rewrites one without reading every kind itself: an
// entry per kind, so a new kind holding values fails to compile here instead of being passed over.

type Mapped = (part: Shown) => Shown;

const whole = (_: Mapped, value: ShownByKind): Shown => value;

const parts: Handlers<Mapped, ShownByKind, [], Shown> = {
  absent: whole,
  cut: whole,
  text: whole,
  integer: whole,
  function: whole,
  future: whole,
  instance: whole,
  object: whole,
  array: (mapped, value) => ({ ...value, items: value.items.map(mapped) }),
  tuple: (mapped, value) => ({ ...value, items: value.items.map(mapped) }),
  struct: (mapped, value) => ({ ...value, fields: value.fields.map(mapped) }),
  variant: (mapped, value) => ({ ...value, fields: value.fields.map(mapped) }),
  map: (mapped, value) => ({
    ...value,
    entries: value.entries.map(([key, held]) => [mapped(key), mapped(held)] as const),
  }),
  shared: (mapped, value) => ({ ...value, value: mapped(value.value) }),
};

/** `value` with each value it holds directly replaced by what `mapped` gives of it. */
export function withParts(value: Shown, mapped: Mapped): Shown {
  return value === null || typeof value !== 'object'
    ? value
    : handlerOf(parts, value)(mapped, value);
}
