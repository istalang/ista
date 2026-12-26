/**
 * A literal written as an indented block (§3.2) is checked as the literal it is; this is what the
 * block adds.
 *
 * - The entries its form leaves out were reported by the parser; their values are checked alone,
 *   so tools still read them, and nothing that walks checked code meets them
 *   (surface/body/sugars.ts).
 * - One standing over no block, which the parser reported, builds nothing: it is of the error
 *   type, so nothing it meets reports again.
 */

import { isBlockMissing, isIndented } from '../../../../syntax/expressions/indented-literals.ts';
import type { Expression } from '../../../../syntax/expressions/index.ts';
import type { BodyContext } from '../../../contexts/body/body-context.ts';
import type { Type } from '../../../types/type/index.ts';
import { errorType } from '../../../types/type/primitives.ts';

/** `node`'s type as `check` gives it, with what an indented block adds (banner). */
export function checkedIndented(context: BodyContext, node: Expression, check: () => Type): Type {
  if (!isIndented(node)) {
    return check();
  }
  for (const entry of node.leftOut) {
    switch (entry.kind) {
      case 'FieldInitializer':
        context.expression(entry.value ?? entry.name);
        break;
      case 'MapEntry':
        context.expression(entry.value);
        break;
      case 'Spread':
        context.expression(entry.expression);
        break;
      case 'StructComprehension':
      case 'Invalid':
        break;
      default:
        context.expression(entry);
    }
  }
  const type = check();
  if (isBlockMissing(node)) {
    context.recordType(node, errorType);
    return errorType;
  }
  return type;
}
