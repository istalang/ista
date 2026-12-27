/**
 * The aliases computed by a call that a declared type's layout names (§4.6), at any depth through
 * the declared types its declaration writes: laying one out, or checking code that handles a
 * value of it, runs their computing functions. A closed use is already the type its call gave, so
 * this is read off the names written (types/written/names/layout-names.ts), never off a type.
 * Types naming each other are closed together (foundation/structures/graphs/closed-sets.ts).
 */

import { closedSets } from '../../../../../../foundation/structures/graphs/closed-sets.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import type { NamedTypeEntity } from '../../../../surface/declared/computed-aliases.ts';
import {
  type ComputedAlias,
  isComputedAlias,
} from '../../../../types/type/computed/computed-aliases.ts';
import { namesWritten } from '../../../../types/written/names/layout-names.ts';

type Seams = Pick<CheckerContext, 'entries' | 'bindings' | 'inputs' | 'typeKeys'>;

/** Each named type's computed aliases (the banner), an entry per group of types naming each other. */
export function computedNamedQuery(
  checker: Seams,
): (named: NamedTypeEntity) => readonly ComputedAlias[] {
  const computed = closedSets<unknown, NamedTypeEntity, NamedTypeEntity, ComputedAlias>(
    checker.entries,
    {
      name: 'computed aliases named',
      identityOf: ({ declaration }) => checker.typeKeys.identityOf(declaration),
      own: (named) =>
        typesNamedBy(checker, named).flatMap(({ declaration }) => computedOf(declaration)),
      edgesOf: (named) =>
        typesNamedBy(checker, named).filter(
          ({ declaration }) => computedOf(declaration).length === 0,
        ),
      targetOf: (edge) => edge,
      through: (_node, _edge, items) => items,
      keyOf: (alias) => String(checker.typeKeys.identityOf(alias)),
    },
  );
  return (named) => {
    const own = computedOf(named.declaration);
    return own.length > 0 ? own : computed(named);
  };
}

/** `declaration` if a call computes it. */
function computedOf(declaration: NamedTypeEntity['declaration']): readonly ComputedAlias[] {
  return declaration.kind === 'TypeAliasDeclaration' && isComputedAlias(declaration)
    ? [declaration]
    : [];
}

/**
 * The declared types `named`'s declaration writes the names of; none for a type parameter, whose
 * bounds the declaration declaring it writes.
 */
function typesNamedBy(checker: Seams, named: NamedTypeEntity): readonly NamedTypeEntity[] {
  const { declaration, module } = named;
  if (declaration.kind === 'TypeBinder') {
    return [];
  }
  const types = namesWritten(checker.inputs.treeOf(module), [declaration], 'layout').flatMap(
    (name) => {
      const entity = checker.bindings.entityOf(module, name);
      return entity?.kind === 'type' ? [entity] : [];
    },
  );
  return [...new Set(types)].filter((each) => each !== named);
}
