/**
 * A value of the statement record as a page reads it (protocol/record/record-protocol.ts
 * `RecordedValue`), from the run's own (`Shown`): each number of the build's turned into its name,
 * a whole number into its digits, and a future into what it is of as its session knows it.
 */

import { type Handlers, handlerOf } from '../../../foundation/structures/kind-table.ts';
import type { Shown, ShownByKind } from '../../../runtime/run/compiled/recording/events.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { Awaited } from '../../protocol/awaited.ts';
import type { RecordedField, RecordedValue } from '../../protocol/record/record-protocol.ts';
import { type TimeTold, timeTold } from '../../protocol/time-told.ts';
import { functionName } from './named.ts';

/** What reading a value asks of the stream it is of. */
export interface Reading {
  readonly names: RecordNames;
  /** What the frame `frame`'s future is of, where its code said. */
  readonly causeOf: (frame: number) => WaitCause | undefined;
  /** `cause` as a page is told what is awaited, a wait on it alike. */
  readonly awaited: (cause: TimeTold<WaitCause>) => Awaited;
}

/** `values` as the parts named `names`, one past the names by its position. */
const fieldsOf = (
  values: readonly Shown[],
  names: readonly string[] | undefined,
  reading: Reading,
): RecordedField[] =>
  values.map((value, position) => ({
    name: names?.[position] ?? String(position),
    value: readValue(value, reading),
  }));

/** A text cut short, as a page reads it. */
const cutText = ({ start, length }: Extract<ShownByKind, { kind: 'text' }>) =>
  ({ kind: 'cutText', start, length }) as const;

const typeName = ({ names }: Reading, type: number) => names.types[type]?.name ?? `type ${type}`;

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
  struct: (reading, { type, fields }) => ({
    kind: 'struct',
    type: typeName(reading, type),
    fields: fieldsOf(fields, reading.names.types[type]?.fields, reading),
  }),
  variant: (reading, value) => {
    const variant = reading.names.types[value.type]?.variants?.[value.variant];
    return {
      kind: 'variant',
      type: typeName(reading, value.type),
      variant: variant?.name ?? String(value.variant),
      fields: fieldsOf(value.fields, variant?.fields, reading),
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
  shared: (reading, { id, type, value }) => ({
    kind: 'shared',
    id,
    type: typeName(reading, type),
    value: readValue(value, reading),
  }),
  instance: (reading, { type, name }) => ({
    kind: 'instance',
    type: typeName(reading, type),
    name: typeof name === 'string' ? name : cutText(name),
  }),
  object: (reading, { id, type }) => ({
    kind: 'object',
    id,
    type: type === undefined ? undefined : typeName(reading, type),
  }),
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
