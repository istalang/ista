/**
 * A small constant written where it stands, as the calls of the run's builders
 * (runtime/run/compiled/value-builders.ts): a loop making a small literal runs them faster than a
 * walk of the pool's (`Lifetimes.fresh`), at the same fuel, node by node (`nodeUnits`).
 */

import { childValues, type Value } from '../../definition/values/values.ts';
import { isPartless, nodeUnits } from '../../foundation/language/fuel-units.ts';
import { literal } from '../literal.ts';

/** How many values, nodes and their parts, a constant is built of where it stands: past them the pool's is walked, in less code. */
const fewParts = 16;

/**
 * `value` as the calls of the builders making it anew, each node held by what holds it, with the
 * units they spend. None for one of many parts, or holding what no builder here makes or a node
 * of no part.
 */
export function builtInPlace(
  value: Value | undefined,
  spellType: (index: number) => string,
): { readonly text: string; readonly units: number } | undefined {
  const built = { units: 0, parts: 0 };
  const text = value === undefined ? undefined : builderCall(value, spellType, built);
  return text === undefined || built.parts > fewParts ? undefined : { text, units: built.units };
}

function builderCall(
  value: Value,
  spellType: (index: number) => string,
  built: { units: number; parts: number },
): string | undefined {
  built.parts += 1;
  if (value === null || typeof value !== 'object') {
    return literal(value);
  }
  // The pool's own, shared at no cost, which only its walk can give.
  if (isPartless(value.kind, childValues(value).length)) {
    return undefined;
  }
  const parts = childValues(value).flatMap((part) => builderCall(part, spellType, built) ?? []);
  if (parts.length < childValues(value).length) {
    return undefined;
  }
  built.units += nodeUnits(value.kind, parts.length);
  switch (value.kind) {
    case 'tuple':
    case 'array':
      return builderCalls[value.kind](parts);
    case 'struct':
      return builderCalls.struct(spellType(value.type), parts);
    case 'variant':
      return builderCalls.variant(spellType(value.type), String(value.variant), parts);
    case 'map':
      return builderCalls.mapOf(
        value.entries.map((_, at) => listed(parts.slice(2 * at, 2 * at + 2))),
      );
    default:
      return undefined;
  }
}

/**
 * The calls of the run's builders (runtime/run/compiled/value-builders.ts `ValueBuilders`), spelled
 * here alone: `into` is what says whether the value is born held (instructions/holders.ts
 * `builtInto`), nothing for one that is.
 */
export const builderCalls = {
  tuple: (elements: readonly string[], into = ''): string => `tuple(${listed(elements)}${into})`,
  array: (items: readonly string[], into = ''): string => `array(${listed(items)}${into})`,
  struct: (type: string, fields: readonly string[], into = ''): string =>
    `struct(${type}, ${listed(fields)}${into})`,
  variant: (type: string, variant: string, fields: readonly string[], into = ''): string =>
    `variant(${type}, ${variant}, ${listed(fields)}${into})`,
  /** Each of `entries` a key and a value `listed`, or a spread of entries. */
  mapOf: (entries: readonly string[], into = ''): string => `mapOf(${listed(entries)}${into})`,
};

/** `values` as an array's elements. */
export const listed = (values: readonly string[]): string => `[${values.join(', ')}]`;
