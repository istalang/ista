/**
 * A run's value as the record holds it (../../../observer/record.ts `Shown`).
 *
 * - **Cut at a size, never whole.** A statement of a loop tells its collection each pass, and a
 *   copy of ten thousand items each pass took 78 times as long as the 64 parts kept here. A text is
 *   cut at its own size, and a whole number past it is told by its size alone: its digits cost
 *   more than its size to write, and every statement reading it would write them.
 * - **Never held.** Holding the run's own value in the record was rejected: a held value is no
 *   longer unique, so every write would copy the whole collection, and a disposable would live
 *   longer than the program says.
 * - **What has an identity is told by it:** a future, a shared struct, any other object. A shared
 *   struct's value is shown with it, one level each, since a cycle of them is legal.
 */

import { hasRole } from '../../../../definition/tables/type-facts.ts';
import type { RunType } from '../../../../definition/tables/types.ts';
import { instanceNameOf } from '../../../../definition/values/instance-handles.ts';
import type { CompositeValue, Value } from '../../../../definition/values/values.ts';
import type { CutText, Shown } from '../../../observer/record.ts';
import type { WaitCause } from '../../../observer/waits.ts';
import { Cell } from '../../objects/cell.ts';
import { Future } from '../../objects/future.ts';
import { Reference } from '../../objects/reference.ts';
import { RunObject } from '../../objects/run-object.ts';

/** How much of a value is shown: its parts, the characters of a text, and how deep its parts go. */
interface Limits {
  readonly parts: number;
  readonly text: number;
  readonly depth: number;
  /** The least whole number told by its size: one of more digits than a text shows characters. */
  readonly largeInteger: bigint;
}

const decimal = 10n;

const limitsOf = (size: Omit<Limits, 'largeInteger'>): Limits => ({
  ...size,
  largeInteger: decimal ** BigInt(size.text),
});

/** A value's, wherever the record tells one: each statement may tell it again. */
export const shownLimits: Limits = limitsOf({ parts: 64, text: 400, depth: 8 });

/** What a start gave, told once and the one value a person may want whole: ten times a value's. */
export const resultLimits: Limits = limitsOf({ parts: 640, text: 4000, depth: 80 });

/** What showing a value reads of its run and stream. */
export interface Showing {
  /** The run's types, which say what an extern value is a handle to. */
  readonly types: readonly RunType[];
  /** What `reference` refers to now. */
  readonly deref: (reference: Reference) => Value;
  /** What `future` is of, where the run knows. */
  readonly matterOf: (future: Future) => WaitCause | undefined;
  /** The frame of the async call running as the execution with this id, where it was told. */
  readonly frameOf: (execution: number) => number | undefined;
}

const hexadecimal = 16;

const digitsPerHexDigit = Math.log10(hexadecimal);

/** Whether `value` is told by its size: it has more digits than a text shows characters. */
const isLarge = (value: bigint, { largeInteger }: Limits): boolean =>
  value >= largeInteger || value <= -largeInteger;

/** A whole number past the size, by its sign and its digits, counted from its hexadecimal ones. */
function shownLarge(value: bigint): Shown {
  const negative = value < 0n;
  const hexDigits = (negative ? -value : value).toString(hexadecimal).length;
  return { kind: 'integer', negative, digits: Math.ceil(hexDigits * digitsPerHexDigit) };
}

/** `text`, cut past `size` characters. */
function shownText(text: string, size: number): string | CutText {
  return text.length > size
    ? { kind: 'text', start: text.slice(0, size), length: text.length }
    : text;
}

/** How many parts of an extern value's payload are shown: a `Decimal` holds two. */
const payloadParts = 8;

/** `payload` where it is plain data, a few parts at most: a number, a text, or a list of those. */
function plainOf(payload: unknown, size: number): Shown | undefined {
  if (typeof payload === 'string') {
    return shownText(payload, size);
  }
  if (typeof payload === 'bigint' || typeof payload === 'number' || typeof payload === 'boolean') {
    return payload;
  }
  if (!Array.isArray(payload) || payload.length > payloadParts) {
    return undefined;
  }
  const items = payload.map((item) => plainOf(item, size));
  return items.every((item) => item !== undefined) ? { kind: 'tuple', items } : undefined;
}

/** An extern value: its type, with what it holds where that is plain data, never a host's object. */
function externShown(type: number, payload: unknown, size: number): Shown {
  const plain = plainOf(payload, size);
  return { kind: 'object', type, ...(plain === undefined ? {} : { payload: plain }) };
}

const absent: Shown = { kind: 'absent' };
const cut: Shown = { kind: 'cut' };

/** `value` as the record holds it, cut at `limits`; a register holding nothing is `absent`. */
export function shownOf(value: unknown, showing: Showing, limits: Limits = shownLimits): Shown {
  return new Sized(showing, limits).shown(value, 0);
}

/** One value being shown: how many of its parts the size still leaves room for. */
class Sized {
  readonly #showing: Showing;
  readonly #limits: Limits;
  #left: number;

  constructor(showing: Showing, limits: Limits) {
    this.#showing = showing;
    this.#limits = limits;
    this.#left = limits.parts;
  }

  shown(value: unknown, depth: number): Shown {
    this.#left -= 1;
    if (value === undefined) {
      return absent;
    }
    if (typeof value === 'string') {
      return shownText(value, this.#limits.text);
    }
    if (typeof value === 'bigint' && isLarge(value, this.#limits)) {
      return shownLarge(value);
    }
    if (value === null || typeof value !== 'object') {
      return value as Shown;
    }
    if (value instanceof Reference) {
      return this.shown(this.#showing.deref(value), depth);
    }
    return value instanceof RunObject
      ? this.#object(value, depth)
      : this.#composite(value as CompositeValue, depth);
  }

  #object(object: RunObject, depth: number): Shown {
    if (object instanceof Future) {
      const of = this.#showing.matterOf(object);
      const frame =
        object.execution === undefined ? undefined : this.#showing.frameOf(object.execution.object);
      return {
        kind: 'future',
        id: object.object,
        ...(of === undefined ? {} : { of }),
        ...(frame === undefined ? {} : { frame }),
      };
    }
    if (!(object instanceof Cell)) {
      return { kind: 'object', id: object.object };
    }
    // A variable's cell is the variable; a shared struct's is the struct, which has an identity.
    return object.shared === undefined
      ? this.shown(object.value, depth)
      : {
          kind: 'shared',
          id: object.object,
          type: object.shared,
          value: depth >= this.#limits.depth ? cut : this.shown(object.value, depth + 1),
        };
  }

  #composite(value: CompositeValue, depth: number): Shown {
    switch (value.kind) {
      case 'array':
        return {
          kind: 'array',
          items: this.#leading(value.elements, depth, (item) => this.shown(item, depth + 1)),
          length: value.elements.length,
        };
      case 'map':
        return {
          kind: 'map',
          entries: this.#leading(
            value.entries,
            depth,
            ([key, held]) => [this.shown(key, depth + 1), this.shown(held, depth + 1)] as const,
          ),
          size: value.entries.length,
        };
      case 'tuple':
        return { kind: 'tuple', items: this.#placed(value.elements, depth) };
      case 'struct':
        return { kind: 'struct', type: value.type, fields: this.#placed(value.fields, depth) };
      case 'variant':
        return {
          kind: 'variant',
          type: value.type,
          variant: value.variant,
          fields: this.#placed(value.fields, depth),
        };
      case 'closure':
        return { kind: 'function', function: value.function };
      case 'extern':
        return hasRole(this.#showing.types, value.type, 'instance')
          ? {
              kind: 'instance',
              type: value.type,
              name: shownText(instanceNameOf(value), this.#limits.text),
            }
          : externShown(value.type, value.payload, this.#limits.text);
      case 'handle':
        return { kind: 'object', id: value.object };
      default:
        return value satisfies never;
    }
  }

  /** Each of `parts` in its place, one past the size or the depth standing as `cut`. */
  #placed(parts: readonly unknown[], depth: number): Shown[] {
    return parts.map((part) =>
      this.#left <= 0 || depth >= this.#limits.depth ? cut : this.shown(part, depth + 1),
    );
  }

  /** The first of `parts` the size leaves room for, none past the depth. */
  #leading<Part, Told>(parts: readonly Part[], depth: number, one: (part: Part) => Told): Told[] {
    const told: Told[] = [];
    for (const part of depth >= this.#limits.depth ? [] : parts) {
      if (this.#left <= 0) {
        break;
      }
      told.push(one(part));
    }
    return told;
  }
}
