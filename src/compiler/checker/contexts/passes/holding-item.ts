/**
 * The top-level item holding a node or an offset of a module: what whoever judges or checks one
 * item alone asks (used code, a constant checked clean, a tools query, which checks the item
 * whole before it answers), so "which item" has one answer. Beside holding-body.ts, which finds
 * the checked body from the same path.
 */

import { lastIndexAtMost } from '../../../../foundation/structures/collections/sorted.ts';
import { memo } from '../../../../foundation/structures/memo/index.ts';
import type { Span } from '../../../../foundation/text/span.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import {
  fieldsDeclarationOf,
  isFieldsFunction,
} from '../../../syntax/declarations/field-defaults.ts';
import type { Declaration } from '../../../syntax/declarations/index.ts';
import { isModuleDirective } from '../../../syntax/declarations/module-directives.ts';
import type { SyntaxNode, SyntaxTree } from '../../../syntax/tree/index.ts';
import { extentIn } from '../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../context.ts';

/**
 * The top-level item of `module` that `node` is or stands in: a fields function's is its struct or
 * enum, whose text it is made from.
 */
export function itemHolding(
  { inputs }: Pick<CheckerContext, 'inputs'>,
  module: ModuleId,
  node: SyntaxNode,
): Declaration | undefined {
  const written =
    node.kind === 'FunctionDeclaration' && isFieldsFunction(node)
      ? fieldsDeclarationOf(node)
      : node;
  const outermost = inputs.holdersOf(module, written).at(-1);
  return inputs
    .itemsOf(module)
    .find((item): item is Declaration => item.kind !== 'Invalid' && item === outermost);
}

/** The item of `tree` holding `offset`: any but its imports and re-exports. */
export function itemAt(tree: SyntaxTree, offset: number): Declaration | undefined {
  const extents = extentsIn(tree);
  const found = extents[lastIndexAtMost(extents, ({ start }) => start, offset)];
  return found !== undefined && offset < found.end ? found.item : undefined;
}

/** An item, and what of its tree's text it covers. */
interface ItemExtent extends Span {
  readonly item: Declaration;
}

const extentsOfTrees = new WeakMap<SyntaxTree, readonly ItemExtent[]>();

/** The items of `tree` but its imports and re-exports, in the order they stand. */
function extentsIn(tree: SyntaxTree): readonly ItemExtent[] {
  return memo(extentsOfTrees, tree, () =>
    tree.root.items.flatMap((item) =>
      item.kind === 'Invalid' || isModuleDirective(item) ? [] : [{ item, ...extentIn(tree, item) }],
    ),
  );
}
