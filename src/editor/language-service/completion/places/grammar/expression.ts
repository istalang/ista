/**
 * What an operand may start with (§10.2): the visible names that are values or begin one, and the
 * words an operand starts with in the body around it (words.ts). A type begins a literal or a
 * static call and a namespace qualifies a name, so both stay; a trait names no value. A variant
 * stands bare only where its enum is expected (§5.3, expected.ts).
 *
 * Every place where an expression starts offers this, a call's argument and a one-field struct
 * literal's unnamed value included, so the rule has one home.
 */

import type { Entity } from '../../../../../compiler/binder/entities/index.ts';
import type { Candidate } from '../../candidate.ts';
import type { Cursor } from '../../cursor.ts';
import { expectedLiterals, expectedVariants, isBareVariant } from '../../expected.ts';
import type { ParsedPlace } from '../../placeholder/index.ts';
import { visibleNames } from '../../visible.ts';
import { type Surroundings, surroundingsOf } from './surroundings.ts';
import { operandWordsIn, wordCandidates } from './words.ts';

/**
 * What an expression written at `place` may start with: where a placeholder parses, in the body it
 * finds around it; at a literal's field, in the body around the literal as written.
 */
export function expressionCandidates(cursor: Cursor, place: ParsedPlace): readonly Candidate[] {
  const { tree, chain } = place.parsed;
  return operandCandidates(cursor, place, surroundingsOf(tree, chain));
}

/**
 * What an operand written at `place` may start with, in a body of the kind `surroundings` gives.
 */
export function operandCandidates(
  cursor: Cursor,
  place: ParsedPlace,
  surroundings: Surroundings,
): readonly Candidate[] {
  return [
    ...operandNames(cursor),
    ...expectedVariants(cursor, place),
    ...expectedLiterals(cursor, place),
    ...wordCandidates(operandWordsIn(surroundings)),
  ];
}

/**
 * The visible names an operand may start with, whatever is expected of it: what a short form's
 * call starts with too (§6.5).
 */
export function operandNames(cursor: Cursor): readonly Candidate[] {
  return visibleNames(cursor, namesValue).filter((candidate) => !isBareVariant(candidate));
}

function namesValue(entity: Entity): boolean {
  return entity.kind !== 'type' || entity.declaration.kind !== 'TraitDeclaration';
}
