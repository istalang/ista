/**
 * A value of the statement record as a page reads it (protocol/record/record-protocol.ts
 * `RecordedValue`), from the run's own (`Shown`): each number of the build's turned into its name,
 * a whole number into its digits, and a future into what it is of as its session knows it.
 */

import { decimalText } from '../../../foundation/language/values/decimal.ts';
import { wellKnown, wellKnownName } from '../../../foundation/language/well-known/index.ts';
import { type Handlers, handlerOf } from '../../../foundation/structures/kind-table.ts';
import type { Shown, ShownByKind } from '../../../runtime/run/compiled/recording/events.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { FieldNames, RecordNames } from '../../build/record-names.ts';
import type { Awaited } from '../../protocol/awaited.ts';
import type { RecordedField, RecordedValue } from '../../protocol/record/record-protocol.ts';
import { type TimeTold, timeTold } from '../../protocol/time-told.ts';
import { functionName } from './named.ts';

/** What reading a value asks of the stream it is of. */
export interface Reading {
  readonly names: RecordNames;
  /** What the frame `frame`'s future is of, where its code said. */
  readonly causeOf: (frame: number) => WaitCause | undefined;
  /** What a future held is of by `cause`, said as what is awaited is. */
  readonly awaited: (cause: TimeTold<WaitCause>) => Awaited;
}

/**
 * `values` as the parts `names` names, in the order their declaration writes them; one past the
 * names by its position.
 */
function fieldsOf(
  values: readonly Shown[],
  names: FieldNames | undefined,
  reading: Reading,
): RecordedField[] {
  const fields = values.map((value, position) => ({
    name: names?.fields[position] ?? String(position),
    value: readValue(value, reading),
  }));
  const declared = names?.declared;
  return declared === undefined || declared.length !== fields.length
    ? fields
    : declared.flatMap((position) => fields[position] ?? []);
}

const decimal = wellKnownName(wellKnown.decimal);

/** The digits of the `Decimal` an extern value of type `type` holding `payload` is; none for any other. */
function decimalOf(type: string | undefined, payload: Shown | undefined): string | undefined {
  if (type !== decimal || payload === null || typeof payload !== 'object') {
    return undefined;
  }
  const [units, scale] = payload.kind === 'tuple' ? payload.items : [];
  return typeof units === 'bigint' && typeof scale === 'bigint'
    ? decimalText({ units, scale })
    : undefined;
}

const time = wellKnownName(wellKnown.time);

/** The last millisecond a JavaScript `Date` holds, either side of 1970. */
const lastDate = 8.64e15;

/**
 * The milliseconds of the `Time` a struct of type `type` holding `fields` is (time.ista: a struct
 * of its one whole number); none for any other, and for one past the last date JavaScript has,
 * which a page could not write.
 */
function timeOf(type: string | undefined, fields: readonly Shown[]): number | undefined {
  const [value] = fields;
  return type === time && typeof value === 'bigint' && Math.abs(Number(value)) <= lastDate
    ? Number(value)
    : undefined;
}

/** A text cut short, as a page reads it. */
const cutText = ({ start, length }: Extract<ShownByKind, { kind: 'text' }>) =>
  ({ kind: 'cutText', start, length }) as const;

/**
 * The type `type` as a page names it: as its author wrote it, `Leave`, and as the build names one
 * no declaration does.
 */
function typeName({ names }: Reading, type: number): string {
  const held = names.types[type];
  return held?.own ?? held?.name ?? `type ${type}`;
}

/** The names of the struct `type`'s fields, where the build holds them. */
function structNames({ names }: Reading, type: number): FieldNames | undefined {
  const held = names.types[type];
  return held?.fields === undefined ? undefined : { ...held, fields: held.fields };
}

const itemsOf = (reading: Reading, items: readonly Shown[]) =>
  items.map((each) => readValue(each, reading));

/** What a value of each kind is to a page. */
const composites: Handlers<Reading, ShownByKind, [], RecordedValue> = {
  absent: (_, value) => value,
  cut: (_, value) => value,
  text: (_, value) => cutText(value),
  integer: (_, { negative, digits }) => ({ kind: 'cutInt', negative, digits }),
  array: (reading, { items, length }) => ({
    kind: 'array',
    items: itemsOf(reading, items),
    length,
  }),
  tuple: (reading, { items }) => ({ kind: 'tuple', items: itemsOf(reading, items) }),
  map: (reading, { entries, size }) => ({
    kind: 'map',
    entries: entries.map(
      ([key, held]) => [readValue(key, reading), readValue(held, reading)] as const,
    ),
    size,
  }),
  struct: (reading, { type, fields }) => {
    const at = timeOf(reading.names.types[type]?.name, fields);
    return at === undefined
      ? {
          kind: 'struct',
          type: typeName(reading, type),
          fields: fieldsOf(fields, structNames(reading, type), reading),
        }
      : { kind: 'time', at };
  },
  variant: (reading, value) => {
    const held = reading.names.types[value.type];
    const variant = held?.variants?.[value.variant];
    const fields = fieldsOf(value.fields, variant, reading);
    if (held?.union !== undefined) {
      // A union holds one of its members, which is the value: a type's, a literal, or nothing.
      const [member] = fields;
      if (value.variant === held.union.none) {
        return { kind: 'none' };
      }
      if (variant?.literal !== undefined) {
        return readValue(variant.literal, reading);
      }
      if (member !== undefined) {
        return member.value;
      }
    }
    return {
      kind: 'variant',
      type: typeName(reading, value.type),
      variant: variant?.name ?? String(value.variant),
      fields,
    };
  },
  function: (reading, value) => ({
    kind: 'function',
    name: functionName(reading.names, value.function),
  }),
  future: (reading, { id, of, frame }) => {
    const cause = of ?? (frame === undefined ? undefined : reading.causeOf(frame));
    return { kind: 'future', id, of: cause && reading.awaited(timeTold(cause)) };
  },
  shared: (reading, { id, type, value }) => {
    const name = typeName(reading, type);
    const held = readValue(value, reading);
    // The struct a shared one holds is told under a type no declaration names: it is the shared one's.
    const isStruct = typeof held === 'object' && held?.kind === 'struct';
    return { kind: 'shared', id, type: name, value: isStruct ? { ...held, type: name } : held };
  },
  instance: (reading, { type, name }) => ({
    kind: 'instance',
    type: typeName(reading, type),
    name: typeof name === 'string' ? name : cutText(name),
  }),
  object: (reading, { id, type, payload }) => {
    const digits = decimalOf(
      type === undefined ? undefined : reading.names.types[type]?.name,
      payload,
    );
    return digits === undefined
      ? { kind: 'object', id, type: type === undefined ? undefined : typeName(reading, type) }
      : { kind: 'decimal', text: digits };
  },
};

/** `value` as a page reads it. */
export function readValue(value: Shown, reading: Reading): RecordedValue {
  if (typeof value === 'bigint') {
    return { kind: 'int', text: value.toString() };
  }
  if (typeof value === 'number') {
    return floatRead(value);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  return handlerOf(composites, value)(reading, value);
}

/** A float as JSON carries it: itself, or the name of one JSON has no number for. */
function floatRead(value: number): RecordedValue {
  if (Number.isNaN(value)) {
    return { kind: 'float', special: 'NaN' };
  }
  if (!Number.isFinite(value)) {
    return { kind: 'float', special: value > 0 ? 'Infinity' : '-Infinity' };
  }
  return Object.is(value, -0) ? { kind: 'float', special: '-0' } : value;
}
