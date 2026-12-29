/**
 * A value of the statement record as a page reads it (protocol/record-protocol.ts
 * `RecordedValue`), from the run's own (`Shown`): each number of the build's turned into its name,
 * a whole number into its digits, and a future into what it is of as its session knows it.
 */

import { type Handlers, handlerOf } from '../../../foundation/structures/kind-table.ts';
import type { Shown } from '../../../runtime/run/compiled/recording/events.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { FutureOf, RecordedField, RecordedValue } from '../../protocol/record-protocol.ts';
import { functionName } from './named.ts';

/** What reading a value asks of the stream it is of. */
export interface Reading {
  readonly names: RecordNames;
  /** What the frame `frame`'s future is of, where its code said. */
  readonly causeOf: (frame: number) => WaitCause | undefined;
  /** The number of the external call filling the future `future` of the stream's runs. */
  readonly callOf: (future: number) => number | undefined;
}

function futureOf(cause: WaitCause, { callOf }: Reading): FutureOf {
  switch (cause.kind) {
    case 'timer':
      return { kind: 'timer', until: Number(cause.until) };
    case 'instance':
      return { kind: 'context', name: cause.instance };
    case 'call':
      return { kind: 'call', extern: cause.extern, call: callOf(cause.future) };
    default:
      return cause;
  }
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

type Composite = Exclude<Shown, null | boolean | string | bigint | number>;

/** A text cut short, as a page reads it. */
const cutText = ({ start, length }: Extract<Composite, { kind: 'text' }>) =>
  ({ kind: 'cutText', start, length }) as const;

const typeName = ({ names }: Reading, type: number) => names.types[type]?.name ?? `type ${type}`;

const itemsOf = (reading: Reading, items: readonly Shown[]) =>
  items.map((each) => readValue(each, reading));

/** What a value of each kind is to a page. */
const composites: Handlers<Reading, Composite, [], RecordedValue> = {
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
    return { kind: 'future', id, of: cause && futureOf(cause, reading) };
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
