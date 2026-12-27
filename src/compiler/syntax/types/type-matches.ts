/**
 * A type `match` and its cases (§4.6), and where a node stands among type `match`es, which decides
 * where `infer` may be written (only in a case's pattern) and where a use of a type `match` alias
 * stays as written (inside one); and the type an alias's body writes, where it is neither a type
 * `match` nor a call computing the alias.
 */

import type { AliasDeclaration } from '../declarations/type-declarations.ts';
import type { WildcardPattern } from '../patterns/index.ts';
import type { SyntaxNode, SyntaxTree } from '../tree/index.ts';
import type { Invalid, NodeOf } from '../tree/node.ts';
import { fieldChildrenOf, parentOf } from '../tree/traversal.ts';
import type { ConditionNode } from './conditions.ts';
import type { InferType, TypeNode } from './index.ts';

/**
 * Where a node stands among type `match`es: in a case's pattern, elsewhere inside one, or outside.
 */
type MatchPlace = 'pattern' | 'match' | 'outside';

/** Where `node` stands in `tree` among type `match`es: the innermost one holding it decides. */
export function matchPlaceOf(tree: SyntaxTree, node: SyntaxNode): MatchPlace {
  let child = node;
  for (let parent = parentOf(tree, node); parent !== undefined; parent = parentOf(tree, parent)) {
    if (parent.kind === 'TypeCase' && parent.pattern === child) {
      return 'pattern';
    }
    if (parent.kind === 'TypeMatch') {
      return 'match';
    }
    child = parent;
  }
  return 'outside';
}

/**
 * `match D:` and its cases (§4.6): the whole body of a type alias or an associated type, the type
 * of its first case matching the subject. `match (A, B):` matches two at once, as a tuple.
 */
export interface TypeMatch extends NodeOf<'TypeMatch'> {
  readonly subject: TypeNode;
  readonly cases: readonly (TypeCase | Invalid)[];
}

/**
 * `case Field<infer T>: T`: what the subject must be, and the type the case gives. A pattern is a
 * condition, which may hold `infer` and a shape (`case struct { id: infer K }:`), or `_`.
 */
export interface TypeCase extends NodeOf<'TypeCase'> {
  readonly pattern: ConditionNode | WildcardPattern;
  readonly type: TypeNode;
}

/** The `infer` types `node` holds, at any depth, in the order written. */
export function inferTypesIn(node: SyntaxNode): readonly InferType[] {
  const inner = fieldChildrenOf(node).flatMap(inferTypesIn);
  return node.kind === 'InferType' ? [node, ...inner] : inner;
}

/**
 * The type `declaration`'s body writes, which its uses unfold to (§4.6); undefined for one a use
 * reduces, a type `match`'s or a call's.
 */
export function typeBodyOf(declaration: AliasDeclaration): TypeNode | undefined {
  const { type } = declaration;
  return type.kind === 'TypeMatch' || type.kind === 'Call' ? undefined : type;
}
