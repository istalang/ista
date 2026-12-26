/**
 * Where a field's annotations stand (§5.5): the struct or variant declaring it, found among
 * its module's items, with the type it is declared with there.
 */

import { memo } from '../../../../foundation/structures/memo/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { DeclaringField } from '../../../syntax/declarations/fields.ts';
import type { Declaration } from '../../../syntax/declarations/index.ts';
import type { Invalid, NodeOf } from '../../../syntax/tree/node.ts';
import type { CheckerContext, ModuleItems } from '../../contexts/context.ts';
import { declaredFieldOf, type FieldOwner } from '../../types/written/keys/declared-fields.ts';
import type { Placed } from './placements.ts';

/**
 * Where the field `node` of `module` stands: in a struct or a variant, with the type it
 * is declared with there; undefined in an anonymous struct, whose field takes no annotation, as
 * resolving its type reported (§5.5). Its owner is found among the module's items, which checking
 * reads, not by walking its tree, and its type is read here, in the entry of its annotations, so
 * the entry depends on both.
 */
export function fieldPlaceOf(
  checker: CheckerContext,
  module: ModuleId,
  node: NodeOf<string>,
): Placed | undefined {
  const owner = ownersIn(checker.inputs.itemsOf(module)).get(node);
  if (owner === undefined) {
    return undefined;
  }
  const field = declaredFieldOf(checker, owner, node as DeclaringField);
  return field && { kind: 'field', field };
}

type Owner = Extract<FieldOwner, Declaration>;

const owners = new WeakMap<ModuleItems, ReadonlyMap<NodeOf<string>, Owner>>();

/**
 * The item of `items` declaring each field: a struct's own or one of its variants'; an anonymous
 * struct's fields are no item's. Kept by the items, since every field of a struct asks for its
 * owner, and a search of the items' fields each time costs a struct its fields squared.
 */
function ownersIn(items: ModuleItems): ReadonlyMap<NodeOf<string>, Owner> {
  return memo(
    owners,
    items,
    () => new Map(items.flatMap((item) => fieldsOf(item).map((field) => [field, item as Owner]))),
  );
}

/** The fields `item` declares, a variant's among them; none for an item that owns no field. */
function fieldsOf(item: Declaration | Invalid): readonly NodeOf<string>[] {
  switch (item.kind) {
    case 'StructDeclaration':
    case 'SharedStructDeclaration':
      return item.fields;
    case 'EnumDeclaration':
      return item.variants.flatMap((variant) => (variant.kind === 'Variant' ? variant.fields : []));
    default:
      return [];
  }
}
