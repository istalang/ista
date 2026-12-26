/**
 * The entity a nominal type's declaration declares, read from the binder: what its types are made
 * of, asked by the checks of a declaration, which start from its syntax.
 */

import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { NominalDeclaration } from '../../../../syntax/declarations/associated-types.ts';
import type { Checker } from '../../../check.ts';
import { isNominalEntity, type NominalEntity } from '../../type/index.ts';

/** The entity a nominal type's declaration declares, which its types are made of. */
export function nominalEntityOf(
  checker: Pick<Checker, 'bindings' | 'moduleOf'>,
  declaration: NominalDeclaration,
): NominalEntity {
  return (
    boundNominalEntityOf(checker, declaration) ??
    unreachable(`'${declaration.name.text}' declares no nominal type.`)
  );
}

/**
 * The entity `declaration` declares, as its checks read it; none where the parser found no name
 * for it, which binds no type.
 */
export function boundNominalEntityOf(
  checker: Pick<Checker, 'bindings' | 'moduleOf'>,
  declaration: NominalDeclaration,
): NominalEntity | undefined {
  const entity = checker.bindings.entityOf(checker.moduleOf(declaration), declaration.name);
  return entity?.kind === 'type' && isNominalEntity(entity) ? entity : undefined;
}
