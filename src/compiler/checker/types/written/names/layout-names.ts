/**
 * The names a piece of syntax writes that say what its values are laid out as or what its code
 * runs: every identifier under it but those of annotations, which stand on a declaration and are
 * no part of it (§5.5), and those of a default beside a written type, which is code run only where
 * a value leaves the field out (§5.2); a default giving its field's type stays, as the type is
 * read off it.
 */

import type { SyntaxNode, SyntaxTree } from '../../../../syntax/tree/index.ts';
import type { Identifier } from '../../../../syntax/tree/node.ts';
import { childrenOf } from '../../../../syntax/tree/traversal.ts';

/** How a walk reads a default beside a written type: a type's layout leaves it out, code keeps it. */
type Reading = 'layout' | 'code';

/** The identifiers under `roots` (the banner), in no order, read as `reading` says. */
export function namesWritten(
  tree: SyntaxTree,
  roots: readonly SyntaxNode[],
  reading: Reading,
): readonly Identifier[] {
  const names: Identifier[] = [];
  const pending = [...roots];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (node.kind === 'Identifier') {
      names.push(node);
    } else if (node.kind !== 'Annotation') {
      const skipped =
        reading === 'layout' && node.kind === 'DeclaredField' && node.type !== undefined
          ? node.defaultValue
          : undefined;
      pending.push(...childrenOf(tree, node).filter((child) => child !== skipped));
    }
  }
  return names;
}
