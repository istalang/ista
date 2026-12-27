/**
 * The links of a cycle through a computed alias's use (§4.6), named for its report: the
 * declarations the entries on its path are of, in the order each needs the next, a function, a
 * constant, a declared type, and another use on it; what an entry is of by its key, or by what its
 * context says it is `of`, so a table added later names its link with no word here.
 */

import type { CycleLink } from '../../../../../../foundation/structures/memo/entries/cycles.ts';
import { targetNames } from '../../../../../syntax/patterns/readings.ts';
import type { SyntaxNode } from '../../../../../syntax/tree/index.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { typeText } from '../../../../types/text/type-text.ts';
import type { RecursiveUse } from '../../../../types/type/index.ts';

/** The declarations whose entries a cycle may pass: what a reader would name as a link. */
const linking: ReadonlySet<string> = new Set<SyntaxNode['kind']>([
  'FunctionDeclaration',
  'VariableDeclaration',
  'ContextConstantDeclaration',
  'StructDeclaration',
  'SharedStructDeclaration',
  'EnumDeclaration',
]);

/**
 * `path`'s links, quoted, each once where it follows itself; an entry of `reductions`, the table
 * of uses, is the use it reduces.
 */
export function linksOf(
  checker: Pick<CheckerContext, 'typeMatches'>,
  path: readonly CycleLink[],
  reductions: string,
): readonly string[] {
  const names = path.flatMap(({ table, key, context }) => {
    if (table === reductions) {
      const { declaration, arguments: given } = context as RecursiveUse;
      return [typeText(checker.typeMatches.useOf(declaration, given))];
    }
    // What the entry is of: its key, or what its context says it is `of`, as lowering's does.
    const of = isNode(key) ? key : (context as { readonly of?: unknown } | undefined)?.of;
    const name = isNode(of) && linking.has(of.kind) ? nameOf(of) : undefined;
    return name === undefined ? [] : [name];
  });
  return names.filter((name, at) => name !== names[at - 1]).map((name) => `'${name}'`);
}

function isNode(key: unknown): key is SyntaxNode {
  return typeof key === 'object' && key !== null && 'kind' in key && 'span' in key;
}

/** The name `node` declares, a constant's its first. */
function nameOf(node: SyntaxNode): string | undefined {
  if (node.kind === 'VariableDeclaration') {
    return node.targets.flatMap(targetNames)[0]?.text;
  }
  return 'name' in node && node.name !== undefined && 'text' in node.name
    ? node.name.text
    : undefined;
}
