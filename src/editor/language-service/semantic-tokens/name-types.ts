/**
 * What each name in a tree is, read from the syntax around it: a declaration's name, a type, a
 * field, a parameter, a label. Highlighting has to answer for every keystroke, and a broken file
 * still has a tree, so it asks the tree alone, never the binder or the checker.
 *
 * What qualifies a name, `X` of `X.Data`, is the one name read from further off: `Self`, a type
 * parameter or an `infer` variable a node holding it declares, or a type the module declares, is a
 * type, as it is named alone; any other is a namespace.
 *
 * A bare name in a pattern is told by its case (§11.3, `bindsInPattern`): cased as a value's it
 * binds, a variable; cased as a type's it refers, to a variant where the module declares one of
 * that name, else to a type, which is all the tree says of a name declared elsewhere. A
 * declaration's or a loop's target binds whatever its case, so its owner names its bare names
 * first, and those alone: a field, a rest or an `as` there keeps the role its own node gives it.
 *
 * Only the nodes that give their names a role are listed; any other name is a variable. A node
 * decides for its own names before its descendants do, so a call's callee is a function even
 * though, as a member access, its name is a field. Names are keyed by where they start, which is
 * how a token finds its own.
 */

import { isMethod } from '../../../compiler/syntax/declarations/function-roles.ts';
import { declaresItsName, type NamedKind } from '../../../compiler/syntax/declared-names.ts';
import { calledName } from '../../../compiler/syntax/expressions/calls/readings.ts';
import type { Expression } from '../../../compiler/syntax/expressions/index.ts';
import type { Pattern } from '../../../compiler/syntax/patterns/index.ts';
import {
  declaredTargets,
  type TargetOwner,
} from '../../../compiler/syntax/statements/declared-targets.ts';
import type { SyntaxNode, SyntaxTree } from '../../../compiler/syntax/tree/index.ts';
import {
  type Identifier,
  isMissingName,
  type QualifiedName,
} from '../../../compiler/syntax/tree/node.ts';
import { spanIn } from '../../../compiler/syntax/tree/positions.ts';
import { ancestorsOf, childrenOf, nodesUnder } from '../../../compiler/syntax/tree/traversal.ts';
import { inferTypesIn } from '../../../compiler/syntax/types/type-matches.ts';
import { bindsInPattern } from '../../../foundation/language/names/naming.ts';
import { selfType } from '../../../foundation/language/well-known/index.ts';
import {
  type Handlers,
  handlerOrElse,
  type SomeHandlers,
} from '../../../foundation/structures/kind-table.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { SemanticType } from './semantic-types.ts';

type Role = readonly [Identifier | undefined, SemanticType];

/** What the tree says of the names in sight of a node, which a path's qualifier may be one of. */
interface Sight {
  /** Whether `qualifier`, the first name of a path written at `node`, names a type there. */
  readonly isType: (node: SyntaxNode, qualifier: Identifier) => boolean;
  /** Whether an enum of the module declares a variant named as `name` is. */
  readonly isVariant: (name: Identifier) => boolean;
  /** The bare names written as patterns in `target`, which a declaration's target binds. */
  readonly bareNamesIn: (target: Pattern) => readonly Identifier[];
}

/** A role for every kind declaring its name, so a new one can't be left a variable unsaid. */
type RolesOf = SomeHandlers<Sight, SyntaxNode, [], readonly Role[]> &
  Handlers<Sight, Extract<SyntaxNode, { readonly kind: NamedKind }>, [], readonly Role[]>;

const named =
  (type: SemanticType) =>
  (_: Sight, node: { readonly name: Identifier }): readonly Role[] => [[node.name, type]];

const labelled = (_: Sight, node: { readonly label: Identifier | undefined }): readonly Role[] => [
  [node.label, 'label'],
];

/** The bare names `owner`'s targets bind: variables, whatever their case (§4.5). */
const bound = (sight: Sight, owner: TargetOwner): readonly Role[] =>
  declaredTargets(owner).flatMap((target) =>
    sight.bareNamesIn(target).map((name): Role => [name, 'variable']),
  );

/**
 * A path's last name as `last`, and its qualifiers as what the first is in `sight` of `node`: a
 * type's parts types, as a type named alone is, a module's parts namespaces.
 */
function qualified(
  sight: Sight,
  node: SyntaxNode,
  path: QualifiedName,
  last: SemanticType,
): readonly Role[] {
  const qualifier = sight.isType(node, path[0]) ? 'type' : 'namespace';
  return path.map((part, index) => [part, index === path.length - 1 ? last : qualifier]);
}

/** The declarations of a module naming a type. */
const typeDeclaring: ReadonlySet<SyntaxNode['kind']> = new Set<NamedKind>([
  'StructDeclaration',
  'SharedStructDeclaration',
  'ExternStructDeclaration',
  'ShapeDeclaration',
  'EnumDeclaration',
  'TraitDeclaration',
  'TypeAliasDeclaration',
]);

/**
 * `tree`'s sight: a qualifier is a type where it is `Self`, a type parameter a node holding it
 * declares, or a type the module declares; else a namespace, which is all the tree says of a name
 * declared elsewhere (an imported type is told from a module by the binder alone).
 */
function sightOf(tree: SyntaxTree): Sight {
  const declared = new Set<string>([selfType]);
  const variants = new Set<string>();
  for (const item of tree.root.items) {
    if (typeDeclaring.has(item.kind) && declaresItsName(item)) {
      declared.add(item.name.text);
    }
    if (item.kind === 'EnumDeclaration') {
      for (const variant of item.variants) {
        if (variant.kind === 'Variant') {
          variants.add(variant.name.text);
        }
      }
    }
  }
  // What a holder declares for what stands in it: its own binders, and a case the `infer`
  // variables of its pattern, which its type reads (§4.6).
  const bindersOf = (holder: SyntaxNode): readonly SyntaxNode[] =>
    holder.kind === 'TypeCase'
      ? inferTypesIn(holder.pattern).map(({ parameter }) => parameter)
      : childrenOf(tree, holder);
  const binds = (holder: SyntaxNode, text: string) =>
    bindersOf(holder).some((child) => child.kind === 'TypeBinder' && child.name.text === text);
  return {
    isType: (node, { text }) =>
      declared.has(text) || ancestorsOf(tree, node).some((holder) => binds(holder, text)),
    isVariant: ({ text }) => variants.has(text),
    bareNamesIn: (target) =>
      nodesUnder(tree, target).flatMap((node) =>
        node.kind === 'NamePattern' && node.path.length === 1 ? node.path : [],
      ),
  };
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
  // A parameter names the whole, if it has a name; its pattern's names are targets (`bound`).
  Parameter: (sight, node) => [[node.name, 'parameter'], ...bound(sight, node)],
  VariableDeclaration: bound,
  Comprehension: bound,
  FieldHeader: bound,
  NamedArgument: named('parameter'),
  FieldInitializer: named('property'),
  ImportedNamespace: (_, node) => [[node.alias, 'namespace']],
  NamedType: (sight, node) => qualified(sight, node, node.path, 'type'),
  NamePattern: (sight, node) => {
    // Type arguments follow only a type's name (§11.3).
    if (node.typeArguments.length > 0) {
      return qualified(sight, node, node.path, 'type');
    }
    if (node.path.length > 1) {
      return qualified(sight, node, node.path, 'enumMember');
    }
    const [name] = node.path;
    return bindsInPattern(name.text) ? [] : [[name, sight.isVariant(name) ? 'enumMember' : 'type']];
  },
  // Only a variant is taken apart as a call (§5.3).
  VariantCallPattern: (sight, node) =>
    qualified(sight, node.callee, node.callee.path, 'enumMember'),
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
  For: (sight, node) => [...labelled(sight, node), ...bound(sight, node)],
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
    const sight = sightOf(tree);
    for (const node of nodesUnder(tree, tree.root)) {
      const rolesOfNode = handlerOrElse<Sight, SyntaxNode, [], readonly Role[]>(
        rolesOf,
        node,
        () => [],
      );
      for (const [identifier, type] of rolesOfNode(sight, node)) {
        name(identifier, type);
      }
      if (node.kind === 'Identifier') {
        name(node, 'variable');
      }
    }
    return found;
  });
}
