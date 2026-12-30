/**
 * The draft a value would have been typed as: what the forms' tests begin from, to check that
 * any value of a type is typed in and read back the same (`filled`), and that a form draws it.
 * No form begins from a value, so the kit has none of this.
 */

import { encodeJson } from '@istalang/ista/json';
import {
  type FieldShape,
  shapeOf,
  type Typed,
  variantFields,
  variantTagKey,
  within,
} from '@istalang/ista/playground';
import { type Draft, type FieldDrafts, fieldDraft } from './draft.ts';

type Fields = Readonly<Record<string, unknown>>;

const fieldsOfValue = (value: unknown): Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : {};

const itemsOfValue = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

function fieldDraftsOf(value: unknown, fields: readonly FieldShape[], typed: Typed): FieldDrafts {
  const given = fieldsOfValue(value);
  return Object.fromEntries(
    fields.map((field) => {
      const { name, schema } = field;
      const of = Object.hasOwn(given, name)
        ? draftOf(given[name], within(typed, schema))
        : undefined;
      return [name, fieldDraft(field, typed, of)];
    }),
  );
}

/** The draft of `value`, decoded with exact whole numbers, as a value of `typed`. */
export function draftOf(value: unknown, typed: Typed): Draft {
  const shape = shapeOf(typed);
  switch (shape.kind) {
    case 'int':
    case 'float':
    case 'decimal':
    case 'string':
      return { kind: 'text', text: String(value) };
    case 'any':
      return { kind: 'text', text: encodeJson(value) };
    case 'literals':
      return { kind: 'text', text: encodeJson(value) };
    case 'bool':
      return { kind: 'bool', value: value === true };
    case 'none':
      return { kind: 'none' };
    case 'optional':
      return {
        kind: 'optional',
        of: value === null ? undefined : draftOf(value, within(typed, shape.of)),
      };
    case 'array':
      return {
        kind: 'items',
        items: itemsOfValue(value).map((item) => draftOf(item, within(typed, shape.items))),
      };
    case 'tuple':
      return {
        kind: 'items',
        items: shape.items.map((item, at) => draftOf(itemsOfValue(value)[at], within(typed, item))),
      };
    case 'map':
      return {
        kind: 'entries',
        entries: Object.entries(fieldsOfValue(value)).map(([key, entry]) => ({
          key,
          value: draftOf(entry, within(typed, shape.values)),
        })),
      };
    case 'struct':
      return { kind: 'fields', fields: fieldDraftsOf(value, shape.fields, typed) };
    default: {
      const chosen = String(fieldsOfValue(value)[variantTagKey]);
      return {
        kind: 'variant',
        chosen,
        fields: fieldDraftsOf(value, variantFields(shape, chosen), typed),
      };
    }
  }
}
