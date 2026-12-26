/**
 * The type a value literal names as the one it builds (§3.2, §3.1): `P` in `P{…}`, `new P{…}`, `P:`
 * and `new P:`. The tree holds that name as a written type, while it reads as a value's: a variant
 * or a struct whose literal the checker typed. Tools asking what such a name is (completion,
 * hover, rename) ask here, so every literal form that names its type is listed once.
 */

import type { SyntaxNode } from '../../tree/index.ts';
import type { FieldsLiteral } from './index.ts';

/** Whether `node` is a literal giving a struct's fields, in braces or over its block (§3.2). */
export function isFieldsLiteral(node: SyntaxNode | undefined): node is FieldsLiteral {
  return node?.kind === 'StructLiteral' || node?.kind === 'NewStructLiteral';
}

/** `holder` where `type` is the type it names as the one it builds; undefined anywhere else. */
export function literalNaming(
  holder: SyntaxNode | undefined,
  type: SyntaxNode,
): FieldsLiteral | undefined {
  return isFieldsLiteral(holder) && holder.type === type ? holder : undefined;
}

/** Whether `literal` builds a shared struct, whose name only a type is (`new`, §5.4). */
export function buildsShared(literal: FieldsLiteral): boolean {
  return literal.kind === 'NewStructLiteral';
}
