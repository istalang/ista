/**
 * What is read off types as written, for the edges of a chain of instances (instance-chains.ts):
 * an edge is whole only where the code says so, never by what a type happens to keep of its parts.
 */

import type { TypeBinder } from '../../../../../syntax/declarations/binders.ts';
import { openKeysIn } from '../../../../types/parts/type-parts.ts';
import type { OpenKey, Type } from '../../../../types/type/index.ts';
import { typeChildren } from '../../../../types/type/type-children.ts';

/**
 * Whether `asked`, a type a read asks for, names `parameter` only whole: as the type itself, or as
 * an argument of a trait of an `any` type in it, never inside a type built from it.
 */
export function namesWhole(asked: Type, parameter: TypeBinder): boolean {
  if (asked.kind === 'parameter') {
    return asked.declaration === parameter;
  }
  const within = typeChildren(asked).filter((child) => openKeysIn(child).includes(parameter));
  if (asked.kind === 'union') {
    return within.every((member) => namesWhole(member, parameter));
  }
  return (
    asked.kind === 'any' &&
    within.every((child) => child.kind === 'parameter' && child.declaration === parameter)
  );
}

/**
 * Reads into `found` what each of `own`'s type parameters `pattern` names is in `type`, the two
 * read side by side: whether every one is a type `type` holds whole, where `pattern` names it.
 * Only a declared type's arguments are read through: what any other type keeps of its parts, a
 * union's members or a computed type's, isn't what is written.
 */
export function argumentsRead(
  pattern: Type,
  type: Type,
  own: ReadonlySet<OpenKey>,
  found: Map<OpenKey, Type>,
): boolean {
  if (pattern.kind === 'parameter' && own.has(pattern.declaration)) {
    found.set(pattern.declaration, found.get(pattern.declaration) ?? type);
    return true;
  }
  if (!openKeysIn(pattern).some((key) => own.has(key))) {
    return true;
  }
  return (
    pattern.kind === 'nominal' &&
    type.kind === 'nominal' &&
    pattern.entity === type.entity &&
    pattern.arguments.length === type.arguments.length &&
    pattern.arguments.every((argument, index) => {
      const given = type.arguments[index];
      return given !== undefined && argumentsRead(argument, given, own, found);
    })
  );
}
