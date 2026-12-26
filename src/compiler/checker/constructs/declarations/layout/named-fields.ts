/**
 * A declaration's fields as its syntax places them, no field typed: a struct's names in name order,
 * the one order its layout follows (§5.2 "Field order"), a field's position by its name, and the
 * written row holding a field. Fixed by syntax, so they hold even while a field default is being
 * checked (index.ts), and each is read off the declaration once: a layout asks for each field's.
 */

import { memo } from '../../../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import {
  type FieldedDeclaration,
  writtenFieldGroupOf,
  writtenFieldGroups,
} from '../../../../syntax/declarations/field-defaults.ts';
import type { DeclaredField } from '../../../../syntax/declarations/fields.ts';
import type { DeclaredStruct } from '../../../../syntax/declarations/structs.ts';
import type { LaidOutField } from '../../../surface/declared/checked-layout.ts';
import { fieldPositionIn, inFieldOrder } from '../../../types/type/fields/field-order.ts';
import type { FieldMember } from '../../../types/type/index.ts';

/** A struct's field as written, and its position in declaration order. */
interface NamedField {
  readonly name: string;
  readonly field: DeclaredField;
  readonly declared: number;
}

const namedFields = new WeakMap<DeclaredStruct, readonly NamedField[]>();

/**
 * A struct's fields in name order, the one order its layout follows, fixed by syntax even while a
 * field default is being checked.
 */
export function namedFieldsOf(declaration: DeclaredStruct): readonly NamedField[] {
  return memo(namedFields, declaration, () =>
    inFieldOrder(
      writtenFieldGroupOf(declaration).fields.map((field, declared) => ({
        name: field.name.text,
        field,
        declared,
      })),
    ),
  );
}

const fieldNames = new WeakMap<DeclaredStruct, readonly string[]>();

/** A struct's field names in name order (`namedFieldsOf`). */
export function fieldNamesOfDeclaration(declaration: DeclaredStruct): readonly string[] {
  return memo(fieldNames, declaration, () => namedFieldsOf(declaration).map(({ name }) => name));
}

/** The member `name` names among `named`, in field order, made by `member`, and its position. */
export function positioned<Named extends { readonly name: string }>(
  named: readonly Named[],
  name: string,
  member: (found: Named) => FieldMember,
): LaidOutField | undefined {
  const index = fieldPositionIn(named, name);
  const found = index === undefined ? undefined : named[index];
  return found === undefined || index === undefined ? undefined : { member: member(found), index };
}

type WrittenRow = ReturnType<typeof writtenFieldGroups>[number];

/** A field in the row that writes it: the row, and the field's place among its fields. */
interface PlacedField {
  readonly row: WrittenRow;
  readonly index: number;
}

const placedFields = new WeakMap<FieldedDeclaration, ReadonlyMap<DeclaredField, PlacedField>>();

/** The written row of `declaration` holding `field`, a field of its own, and its place there. */
export function groupOf(declaration: FieldedDeclaration, field: DeclaredField): PlacedField {
  const placed = memo(
    placedFields,
    declaration,
    () =>
      new Map(
        writtenFieldGroups(declaration).flatMap((row) =>
          row.fields.map((each, index) => [each, { row, index }] as const),
        ),
      ),
  );
  return placed.get(field) ?? unreachable('A declared field belongs to a written field group.');
}
