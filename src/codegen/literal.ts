/**
 * JavaScript source for the data code carries: a constant, a place's path, a switch's targets, a
 * name, a type (docs/arch/codegen.md). A composite constant is spelled once, as a local the program
 * makes as it is instantiated (`constantLines`), so the run reads no table of them.
 *
 * - Values as they are in memory (definition/values/values.ts): an `Int` a bigint literal, a
 *   `Float` a number, NaN, the infinities and -0 included, which JSON can't spell.
 * - Strings and keys are quoted as JSON quotes them, so no key needs to be an identifier, with the
 *   line and paragraph separators escaped too: JavaScript counts them as line breaks, which would
 *   move every line after and so the instruction each line names (entry.ts).
 */

import { childValues, type Value } from '../definition/values/values.ts';
import { nodeUnits } from '../foundation/language/fuel-units.ts';

/**
 * The expression of constant `index` of `constants`: a primitive inline, anything else its local,
 * `k<index>`, the index as `spell` spells it (instructions/entry-scope.ts `TableSpelling`).
 */
export function constantExpression(
  constants: readonly Value[],
  index: number,
  spell: (index: number) => string = String,
): string {
  const value = constants[index];
  return isComposite(value) ? `k${spell(index)}` : literal(value);
}

/**
 * The lines making each composite constant of `constants` a local, once per run, pinned: a
 * constant is every instance's, held for good, so code never changes one in place.
 */
export function constantLines(constants: readonly Value[]): readonly string[] {
  return constants.flatMap((value, index) =>
    isComposite(value) ? [`const k${index} = ${literal(value)}; pin(k${index});`] : [],
  );
}

function isComposite(value: Value | undefined): boolean {
  return value !== null && typeof value === 'object';
}

/** How many values, nodes and their parts, a constant is built of where it stands: past them the pool's is walked, in less code. */
const fewParts = 16;

/**
 * `value` as the calls of the builders making it anew, each node held by what holds it
 * (runtime/run/compiled/value-builders.ts), at the units the instructions building it would spend
 * (control/built-units.ts): a loop making a small literal runs them faster than a walk of the
 * pool's. None for one of many parts, or holding what no builder here makes.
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

/** `values` as an array's elements. */
export const listed = (values: readonly string[]): string => `[${values.join(', ')}]`;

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

/** `data`, built of JSON, bigints and numbers, as a JavaScript expression. */
export function literal(data: unknown): string {
  switch (typeof data) {
    case 'bigint':
      return `${data}n`;
    case 'number':
      // NaN and the infinities print as the globals of those names.
      return Object.is(data, -0) ? '-0' : String(data);
    case 'string':
      return stringLiteral(data);
    case 'boolean':
      return JSON.stringify(data);
    case 'object':
      return objectLiteral(data);
    case 'undefined':
      return 'undefined';
    default:
      throw new TypeError(`No literal of a ${typeof data}.`);
  }
}

function objectLiteral(data: object | null): string {
  if (data === null) {
    return 'null';
  }
  if (Array.isArray(data)) {
    return `[${data.map(literal).join(',')}]`;
  }
  const fields = Object.entries(data).map(
    ([key, value]) => `${stringLiteral(key)}:${literal(value)}`,
  );
  return `{${fields.join(',')}}`;
}

/** `text` as a JavaScript string literal on one line. */
function stringLiteral(text: string): string {
  return JSON.stringify(text).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}
