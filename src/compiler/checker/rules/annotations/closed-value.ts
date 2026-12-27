/**
 * What an annotation's value names of what stands around it (§5.5). It is computed by the build
 * where it is declared, with no function running around it, so a variable of a function it stands
 * in (a parameter, a local, a local function) is no value there; a variable its own code declares,
 * a lambda's parameter or a block's `let`, is its own. A type parameter it names is closed only at
 * an instantiation of its declaration, which decides how its value is computed (value.ts). Both
 * are read off its text: nothing else in scope has a type or a value of either.
 */

import { namesTypeParameter } from '../../../binder/entities/index.ts';
import type { VariableOwner } from '../../../binder/entities/variables.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { Annotation } from '../../../syntax/items.ts';
import type { Identifier } from '../../../syntax/tree/node.ts';
import { nodesUnder } from '../../../syntax/tree/traversal.ts';
import type { CheckerContext } from '../../contexts/context.ts';

/** The names in `annotation`'s value, of `module`, that name a variable of a function around it. */
export function localsNamedIn(
  checker: Pick<CheckerContext, 'inputs' | 'bindings' | 'constantTypeNamed'>,
  module: ModuleId,
  annotation: Annotation,
): readonly Identifier[] {
  const nodes = nodesUnder(checker.inputs.treeOf(module), annotation.value);
  const own = new Set<object>(nodes);
  return nodes.flatMap((node) => {
    if (node.kind !== 'Identifier') {
      return [];
    }
    const entity = checker.bindings.entityOf(module, node);
    const isLocal =
      entity?.kind === 'variable' &&
      !own.has(entity.owner) &&
      !moduleLevel.has(entity.owner.kind) &&
      checker.constantTypeNamed(module, node) === undefined;
    return isLocal ? [node] : [];
  });
}

/**
 * Whether `annotation`'s value, of `module`, names a type parameter of a declaration it stands in
 * or on, at any depth, a lambda's code included (`fn(): 1 is T`), or `Self`: one its own code
 * declares is its own.
 */
export function namesTypeParameterIn(
  checker: Pick<CheckerContext, 'inputs' | 'bindings'>,
  module: ModuleId,
  annotation: Annotation,
): boolean {
  const nodes = nodesUnder(checker.inputs.treeOf(module), annotation.value);
  const own = new Set<object>(nodes);
  return nodes.some((node) => {
    const bound = node.kind === 'Identifier' ? checker.bindings.entityOf(module, node) : undefined;
    return bound?.kind === 'self' || (namesTypeParameter(bound) && !own.has(bound.declaration));
  });
}

/** The owners of a variable a module declares, which every value may name. */
const moduleLevel = new Set<VariableOwner['kind']>([
  'ExternConstantDeclaration',
  'ContextConstantDeclaration',
]);
