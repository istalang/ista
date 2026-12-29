/**
 * The values a shown value holds (events.ts `Shown`), for whoever rewrites one without reading
 * every kind itself: a table with an entry per kind, so a new kind that holds values fails to
 * compile here instead of being passed over by a walk of someone's own.
 */

import { type Handlers, handlerOf } from '../../../../foundation/structures/kind-table.ts';
import type { Shown, ShownByKind } from './events.ts';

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
