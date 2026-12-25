/**
 * What each name in a tree is, read from the syntax around it: a declaration's name, a type, a
 * field, a parameter, a label. Highlighting has to answer for every keystroke, and a broken file
 * still has a tree, so it asks the tree alone, never the binder or the checker.
 *
 * Only the nodes that give their names a role are listed; any other name is a variable. A node
 * decides for its own names before its descendants do, so a call's callee is a function even
 * though, as a member access, its name is a field. Names are keyed by where they start, which is
 * how a token finds its own.
 */

import { isMethod } from '../../../compiler/syntax/declarations/function-roles.ts';
import type { NamedKind } from '../../../compiler/syntax/declarations/index.ts';
import { calledName } from '../../../compiler/syntax/expressions/calls/readings.ts';
import type { Expression } from '../../../compiler/syntax/expressions/index.ts';
import type { SyntaxNode, SyntaxTree } from '../../../compiler/syntax/tree/index.ts';
import {
  type Identifier,
  isMissingName,
  type QualifiedName,
} from '../../../compiler/syntax/tree/node.ts';
import { spanIn } from '../../../compiler/syntax/tree/positions.ts';
import { nodesUnder } from '../../../compiler/syntax/tree/traversal.ts';
import {
  type Handlers,
  handlerOrElse,
  type SomeHandlers,
} from '../../../foundation/structures/kind-table.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { SemanticType } from './semantic-types.ts';

type Role = readonly [Identifier | undefined, SemanticType];

/** A role for every kind declaring its name, so a new one can't be left a variable unsaid. */
type RolesOf = SomeHandlers<undefined, SyntaxNode, [], readonly Role[]> &
  Handlers<undefined, Extract<SyntaxNode, { readonly kind: NamedKind }>, [], readonly Role[]>;

const named =
  (type: SemanticType) =>
  (_: undefined, node: { readonly name: Identifier }): readonly Role[] => [[node.name, type]];

const labelled = (
  _: undefined,
  node: { readonly label: Identifier | undefined },
): readonly Role[] => [[node.label, 'label']];

/** A path's qualifiers as namespaces, and its last name as `last`. */
function qualified(path: QualifiedName, last: SemanticType): readonly Role[] {
  return path.map((part, index) => [part, index === path.length - 1 ? last : 'namespace']);
}

/** The name a call, or a template's tag, calls: a function's, or a method's after its receiver. */
function calleeRoles(callee: Expression): readonly Role[] {
  if (callee.kind === 'Identifier') {
    return [[callee, 'function']];
  }
  return callee.kind === 'MemberAccess' ? [[callee.member, 'method']] : [];
}

/** The struct's name an annotation's value names it by, where no literal's type names it. */
function annotatedStruct(value: Expression): readonly Role[] {
  switch (value.kind) {
    case 'Identifier':
      return [[value, 'type']];
    case 'MemberAccess':
      return [[value.member, 'type']];
    case 'TypeApplication':
      return annotatedStruct(value.target);
    default:
      return [];
  }
}

// biome-ignore-start lint/style/useNamingConvention: the keys are the tree's node kinds.
const rolesOf: RolesOf = {
  FunctionDeclaration: (_, node) => [
    [node.owner, 'type'],
    [node.name, isMethod(node) ? 'method' : 'function'],
  ],
  Lambda: (_, node) => [[node.name, 'function']],
  StructDeclaration: named('struct'),
  SharedStructDeclaration: named('struct'),
  ExternStructDeclaration: named('struct'),
  ShapeDeclaration: named('interface'),
  EnumDeclaration: named('enum'),
  TraitDeclaration: named('interface'),
  TypeAliasDeclaration: named('type'),
  AssociatedType: named('type'),
  MemberType: named('type'),
  ExternConstantDeclaration: named('variable'),
  ContextConstantDeclaration: named('variable'),
  TypeBinder: named('typeParameter'),
  DeclaredField: named('property'),
  FieldEntry: (_, node) => (node.field.kind === 'Identifier' ? [[node.field, 'property']] : []),
  Variant: named('enumMember'),
  // A pattern's names are its own nodes'; a parameter names only the whole, if it has a name.
  Parameter: (_, node) => (node.name === undefined ? [] : [[node.name, 'parameter']]),
  NamedArgument: named('parameter'),
  FieldInitializer: named('property'),
  ImportedNamespace: (_, node) => [[node.alias, 'namespace']],
  NamedType: (_, node) => qualified(node.path, 'type'),
  NamePattern: (_, node) => {
    // Type arguments follow only a type's name (§11.3).
    if (node.typeArguments.length > 0) {
      return qualified(node.path, 'type');
    }
    return node.path.length > 1 ? qualified(node.path, 'enumMember') : [];
  },
  BindFieldPattern: (_, node) => [[node.field, 'property']],
  CompareFieldPattern: (_, node) => [[node.field, 'property']],
  NestedFieldPattern: (_, node) => [[node.field, 'property']],
  NamedPatternArgument: (_, node) => [[node.name, 'property']],
  MemberAccess: (_, node) => [[node.member, 'property']],
  Call: (_, node) => calleeRoles(calledName(node)),
  // Only a function's name takes type arguments as a value (§6.4).
  TypeApplication: (_, node) => calleeRoles(node.target),
  TemplateLiteral: (_, node) => (node.tag === undefined ? [] : calleeRoles(node.tag)),
  // An annotation is a struct value (§5.5); written bare, qualified or given type arguments, its
  // name is still the struct's.
  Annotation: (_, node) => annotatedStruct(node.value),
  For: labelled,
  FieldLoop: labelled,
  While: labelled,
  Break: labelled,
  Continue: labelled,
};
// biome-ignore-end lint/style/useNamingConvention: the keys are the tree's node kinds.

const roles = new WeakMap<SyntaxTree, ReadonlyMap<number, SemanticType>>();

/** The kind of every name written in `tree`, by the offset it starts at. */
export function nameTypesOf(tree: SyntaxTree): ReadonlyMap<number, SemanticType> {
  return memo(roles, tree, () => {
    const found = new Map<number, SemanticType>();
    const name = (identifier: Identifier | undefined, type: SemanticType) => {
      if (identifier !== undefined && !isMissingName(identifier)) {
        const { start } = spanIn(tree, identifier.span);
        found.set(start, found.get(start) ?? type);
      }
    };
    for (const node of nodesUnder(tree, tree.root)) {
      const rolesOfNode = handlerOrElse<undefined, SyntaxNode, [], readonly Role[]>(
        rolesOf,
        node,
        () => [],
      );
      for (const [identifier, type] of rolesOfNode(undefined, node)) {
        name(identifier, type);
      }
      if (node.kind === 'Identifier') {
        name(node, 'variable');
      }
    }
    return found;
  });
}
