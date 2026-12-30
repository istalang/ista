/**
 * A type in the page's words, as Ista writes it: beside a field of a form, and where a call says
 * what it returns. Read off the schema (shape.ts), so a struct and an enum go by their names.
 */

import { shapeOf, type Typed, within } from '@istalang/ista/playground';

/** The type `typed` describes: `Int`, `Array<String>`, `Leave`, `String?`. */
export function typeWords(typed: Typed): string {
  const shape = shapeOf(typed);
  const of = (schema: Typed['schema']) => typeWords(within(typed, schema));
  switch (shape.kind) {
    case 'int':
      return 'Int';
    case 'float':
      return 'Float';
    case 'decimal':
      return 'Decimal';
    case 'bool':
      return 'Bool';
    case 'string':
      return 'String';
    case 'none':
      return 'None';
    case 'optional':
      return `${of(shape.of)}?`;
    case 'array':
      return `Array<${of(shape.items)}>`;
    case 'map':
      return `Map<String, ${of(shape.values)}>`;
    case 'tuple':
      return `(${shape.items.map(of).join(', ')})`;
    case 'struct':
      return shape.name ?? 'struct';
    case 'enum':
      return shape.name ?? shape.variants.map(({ name }) => name).join(' | ');
    case 'literals':
      return shape.values.map((value) => JSON.stringify(value)).join(' | ');
    default:
      return 'any value, as JSON';
  }
}
