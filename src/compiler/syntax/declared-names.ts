/**
 * Which nodes declare a name, and the name each declares: one list for every tool that asks, so a
 * new kind of declaration fails to compile until it says whether it names itself (an editor's
 * completion, navigation and highlighting each kept a list of their own, and they drifted). A
 * lambda's name and an `as` pattern's are bound by an expression and a pattern, not declared by a
 * declaration or a part of one: a tool that takes them too says so beside its use.
 */

import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { AssociatedType, RequiredAssociatedType } from './declarations/associated-types.ts';
import type { TypeBinder } from './declarations/binders.ts';
import type { DeclaringField } from './declarations/fields.ts';
import type { ConstantDeclaration, Declaration } from './declarations/index.ts';
import type { ModuleDirective } from './declarations/module-directives.ts';
import type { Variant } from './declarations/type-declarations.ts';
import type { Parameter } from './expressions/closures/parameters.ts';
import type { Identifier } from './tree/node.ts';
import type { FieldEntry } from './types/conditions.ts';

/** What declares a name: a declaration, or a part of one. A constant's name is its pattern's. */
type NameDeclaring =
  | Exclude<Declaration, ModuleDirective | ConstantDeclaration>
  | AssociatedType
  | RequiredAssociatedType
  | TypeBinder
  | Variant
  | DeclaringField;

/** What declares the name it holds as `name`; a parameter taking a pattern holds none. */
type Named = Exclude<NameDeclaring, FieldEntry | RequiredAssociatedType> | Parameter;
// biome-ignore-start lint/style/useNamingConvention: the keys are the tree's node kinds.

const namedKinds = {
  FunctionDeclaration: true,
  StructDeclaration: true,
  SharedStructDeclaration: true,
  ExternStructDeclaration: true,
  ExternConstantDeclaration: true,
  ContextConstantDeclaration: true,
  EnumDeclaration: true,
  TraitDeclaration: true,
  ShapeDeclaration: true,
  TypeAliasDeclaration: true,
  AssociatedType: true,
  TypeBinder: true,
  Variant: true,
  DeclaredField: true,
  Parameter: true,
} as const satisfies Record<Named['kind'], true>;
// biome-ignore-end lint/style/useNamingConvention: the keys are the tree's node kinds.

/** A kind of node declaring the name it holds as `name`: what a tool lists them by. */
export type NamedKind = Named['kind'];

/** Whether `node` declares the name it holds as `name`. */
export function declaresItsName(node: { readonly kind: string }): node is Named {
  return Object.hasOwn(namedKinds, node.kind);
}

/**
 * The name `node` declares: an associated type requirement's is its binder's, and a struct type's
 * entry's is its field, whatever its condition.
 */
export function nameDeclaredBy(node: NameDeclaring): Identifier {
  switch (node.kind) {
    case 'RequiredAssociatedType':
      return node.binder.name;
    case 'FieldEntry':
      return node.field.kind === 'Identifier'
        ? node.field
        : unreachable("A field's entry names its field.");
    default:
      return node.name;
  }
}
