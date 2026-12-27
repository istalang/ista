/**
 * The reads of annotations a function reaches, and what an instantiation decides of them (§5.5).
 *
 * - A function's reads are the queries its calls of `annotations` ask, closed over the calls it
 *   makes (../closed-over-calls.ts): `annotations` itself asks one, of its own type parameters.
 * - A read in a field loop over a struct the instantiation makes known asks once per field the
 *   loop's key ranges over (`rangedNames`), as lowering writes one pass per field.
 * - `annotation` reads by identity; it is a read all the same.
 */

import { typeParametersOf } from '../../../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import {
  type AnnotationQuery,
  annotationQuery,
  askedTypes,
  concreteQuery,
  readBy,
} from '../../../../surface/declared/annotations/annotation-queries.ts';
import { isKnown } from '../../../../types/parts/knowing.ts';
import { substitute } from '../../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../../types/parts/substitution-building.ts';
import { mentionsError } from '../../../../types/parts/type-parts.ts';
import { rangedNames } from '../../../../types/type/fields/ranged-keys.ts';
import { parameterType, type Type } from '../../../../types/type/index.ts';
import { literalType } from '../../../../types/type/literals.ts';
import type { ClosedCalls, Instance } from '../closed-over-calls.ts';

export class DecidedReads {
  readonly #checker: CheckerContext;
  /** Each function's reads, as its code asks them (the banner). */
  readonly #reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[];

  constructor(checker: CheckerContext, closed: ClosedCalls) {
    this.#checker = checker;
    this.#reads = closed.over<AnnotationQuery>({
      name: 'annotation reads',
      own: (declaration) => ownReads(checker, declaration),
      typesOf: askedTypes,
      mapped: (query, { type }) => concreteQuery(query, type),
      keyedBy: askedTypes,
    });
  }

  /** Each read `call`'s function reaches whose types its type arguments decide, once per field. */
  decided({ function: declaration, typeArguments }: Instance): readonly AnnotationQuery[] {
    const { typeRules } = this.#checker;
    const given = substitutionFor(declaration.typeParameters, typeArguments);
    const concrete = (type: Type) => substitute(type, given, typeRules);
    return this.#reads(declaration).flatMap((open) =>
      perField(concreteQuery(open, concrete)).filter(isDecided),
    );
  }
}

/**
 * The read `declaration` itself is, the prelude's `annotation` or `annotations` asking of its type
 * parameters.
 */
function ownReads(
  checker: CheckerContext,
  declaration: FunctionDeclaration,
): readonly AnnotationQuery[] {
  const parameters = typeParametersOf(declaration.typeParameters).map(parameterType);
  const read = readBy(checker, declaration);
  return read === undefined ? [] : [annotationQuery(read, parameters)];
}

/** `query` once per field its key ranges over; itself where its key ranges over none. */
function perField(query: AnnotationQuery): readonly AnnotationQuery[] {
  const { target } = query;
  const names = target.kind === 'field' ? rangedNames(target.key) : undefined;
  return names === undefined
    ? [query]
    : names.map((name) => ({ ...query, target: { kind: 'field', key: literalType(name) } }));
}

/** Whether every type `query` asks of is known, so the annotations it finds are. */
function isDecided(query: AnnotationQuery): boolean {
  return askedTypes(query).every((type) => isKnown(type) && !mentionsError(type));
}
