/**
 * What accepting a callable or a variant with fields writes, which depends on the place: only where
 * a value or a pattern is written does a name open its call, a variant's as a function's (§5.3),
 * never in an import, a type or a declared name; an annotation is a struct's value, in braces.
 * Where a function value is expected that the call's result doesn't fit, a function or a variant
 * with fields is that value, its name alone (§6.4). A `(` or `{` already after the cursor on its
 * line is the call's or the literal's own, so the name is written alone there; one on a later line
 * starts a statement of its own (a tuple, a block).
 */

import {
  bindValue,
  isBinding,
} from '../../../../compiler/checker/resolution/choosing/binding/binding.ts';
import { signatureOf } from '../../../../compiler/checker/resolution/choosing/choice.ts';
import { closureTypeOf } from '../../../../compiler/checker/resolution/choosing/function-values.ts';
import type { VariantMember } from '../../../../compiler/checker/surface/declared/checked-layout.ts';
import { expectedFunction } from '../../../../compiler/checker/types/fitting/expected/index.ts';
import { sameNormalForm } from '../../../../compiler/checker/types/identity/identity.ts';
import type { Type } from '../../../../compiler/checker/types/type/index.ts';
import { errorType } from '../../../../compiler/checker/types/type/primitives.ts';
import { typeParametersOf } from '../../../../compiler/syntax/declarations/binders.ts';
import { fieldsFunctionOf } from '../../../../compiler/syntax/declarations/field-defaults.ts';
import { isMethod } from '../../../../compiler/syntax/declarations/function-roles.ts';
import type { FunctionDeclaration } from '../../../../compiler/syntax/declarations/functions.ts';
import type { Variant } from '../../../../compiler/syntax/declarations/type-declarations.ts';
import { fitsExpected, type Presenting, type Shown } from './presenting.ts';

/**
 * Where a function value is expected, the expected type when `declaration` fits it as a value
 * (§6.4), at `typeArguments`: bound and typed as checking binds and types one
 * (resolution/choosing/function-values.ts), each parameter taken matching exactly. Nothing
 * otherwise, a method among them, or a generic one given no arguments, whose instance only checking
 * finds.
 */
export function givenAsValue(
  { cursor: { checker }, expected }: Presenting,
  declaration: FunctionDeclaration,
  typeArguments: readonly Type[] = [],
): readonly Type[] {
  const shape = expectedFunction(expected);
  if (
    shape === undefined ||
    expected === undefined ||
    shape.pack !== undefined ||
    isMethod(declaration) ||
    typeParametersOf(declaration.typeParameters).length !== typeArguments.length
  ) {
    return [];
  }
  const slots = signatureOf(checker, declaration).parameters;
  const binding = bindValue(
    { slots, takesContext: false },
    shape.parameters.map(() => ({})),
  );
  if (!isBinding(binding)) {
    return [];
  }
  const instance = { declaration, typeArguments, witnesses: new Map() };
  const value = closureTypeOf(checker, { instance, binding });
  const takesExactly = value.parameters.every(({ type }, index) =>
    sameNormalForm(type, shape.parameters[index]?.type ?? errorType),
  );
  return takesExactly && checker.fitOf(value, expected) !== undefined ? [expected] : [];
}

/** `givenAsValue` of the constructor of `variant`, of the enum type `enumType` (§5.3). */
export function variantGivenAsValue(
  presenting: Presenting,
  variant: VariantMember,
  enumType: Type,
): readonly Type[] {
  const declaration = enumType.kind === 'nominal' ? enumType.entity.declaration : undefined;
  if (enumType.kind !== 'nominal' || declaration?.kind !== 'EnumDeclaration') {
    return [];
  }
  const node = declaration.variants.find(
    (each): each is Variant => each.kind === 'Variant' && each.name.text === variant.name,
  );
  const making = node && fieldsFunctionOf(declaration, node);
  return making === undefined ? [] : givenAsValue(presenting, making, enumType.arguments);
}

/**
 * Accepting a callable named `name`: its call, the cursor between the parentheses, and its
 * signature shown; in a pattern, a variant's call pattern, whose fields' names are listed next. A
 * name is an identifier, so it holds nothing a snippet escapes.
 */
export function called(presenting: Presenting, name: string): Partial<Shown> {
  const { writesValue, follows } = presenting;
  return writesValue && follows !== '('
    ? {
        insert: { kind: 'snippet', snippet: `${name}($0)` },
        next: writesPattern(presenting) ? 'completion' : 'signatureHelp',
      }
    : { commit: ['('] };
}

/** Whether the place writes a pattern: one starting, or a variant qualified in one. */
function writesPattern({ place }: Presenting): boolean {
  return place.kind === 'pattern' || (place.kind === 'member' && place.names === 'variant');
}

/**
 * Accepting a function or a variant with fields, either of which may be named as a value (§6.4):
 * where a function value is expected that none of `results`, what its call gives, fits, the name
 * alone; else its call.
 */
export function calledOrNamed(
  presenting: Presenting,
  name: string,
  results: readonly Type[],
): Partial<Shown> {
  const namesValue =
    !writesPattern(presenting) &&
    expectedFunction(presenting.expected) !== undefined &&
    !results.some((result) => fitsExpected(presenting, result));
  return namesValue ? { commit: ['('] } : called(presenting, name);
}

/**
 * Accepting a variant: with fields, its call, unless a `{` follows the name, whose text is then
 * left as written; a variant without fields is a value, its name alone (§5.3).
 */
export function constructed(
  presenting: Presenting,
  name: string,
  { hasFields, enums }: { readonly hasFields: boolean; readonly enums: readonly Type[] },
): Partial<Shown> {
  return hasFields && presenting.follows !== '{' ? calledOrNamed(presenting, name, enums) : {};
}

/** Accepting a struct as an annotation's value: with fields, its braces, listed next (§5.5). */
export function annotationValue(
  { writesValue, follows }: Presenting,
  name: string,
  hasFields: boolean,
): Partial<Shown> {
  return writesValue && hasFields && follows !== '{'
    ? { insert: { kind: 'snippet', snippet: `${name}{$0}` }, next: 'completion' }
    : {};
}
