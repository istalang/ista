/**
 * The reads of annotations an instantiation reaches, each of which must read every annotation it
 * finds (§5.5). `annotations<X, S, K>()` gives each annotation converting into `X` as a value
 * given where an `X` is expected, and one converting into several members of a union, none
 * closer, is no member of it: an error for a value (5222), so an error for the read (5962), never
 * an annotation left out. Which annotations a read finds is known once `X`, `S` and `K` are, so
 * it is judged where they are decided: at the read when its type arguments are written there,
 * the read being an instantiation of the prelude's `annotations`; else where the instantiation of
 * the function reading is written, as an entry into an `any` type is (any-entries.ts).
 *
 * - A function's reads are the queries its calls of `annotations` ask, closed over the calls it
 *   makes (closed-over-calls.ts): `annotations` itself asks one, of its own type parameters.
 * - A read in a field loop over a struct the instantiation makes known asks once per field the
 *   loop's key ranges over (`rangedNames`), as lowering writes one pass per field.
 * - A read converts each annotation it takes into the type asked for, as code converts a value,
 *   so the witnesses one carries into an `any` asked for are instantiated where the read is
 *   (`carried`), with no body recording the conversion (rules/reach/unwritten-instantiations.ts).
 * - `annotation` reads by identity, so it has no such case.
 *
 * Rejected: reporting at the read inside the generic function. It would blame a library for the
 * types its caller chose, and need a channel from instantiations back to a body checked once.
 */

import { typeParametersOf } from '../../../../syntax/declarations/binders.ts';
import { declaredFunctionName } from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { callsPutIn } from '../../../rules/reach/carried-witnesses.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import {
  annotationsRead,
  unreadType,
  writtenReaders,
} from '../../../surface/declared/annotations/annotation-answers.ts';
import {
  type AnnotationQuery,
  annotationQuery,
  askedTypes,
  concreteQuery,
  readBy,
} from '../../../surface/declared/annotations/annotation-queries.ts';
import { conversionsOf } from '../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { type Substitution, substitute } from '../../../types/parts/substitution.ts';
import { mentionsError } from '../../../types/parts/type-parts.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { rangedNames } from '../../../types/type/fields/ranged-keys.ts';
import { parameterType, type Type } from '../../../types/type/index.ts';
import { literalType } from '../../../types/type/literals.ts';
import { closedOverCalls, type InstantiationCheck } from './closed-over-calls.ts';

export class AnnotationReads implements InstantiationCheck {
  readonly #checker: CheckerContext;
  readonly #reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[];

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.#reads = closedOverCalls<AnnotationQuery>(checker, {
      name: 'annotation reads',
      own: (declaration) => ownReads(checker, declaration),
      typesOf: askedTypes,
      mapped: (query, { type }) => concreteQuery(query, type),
      keyedBy: askedTypes,
    });
  }

  /** That a read `declaration` reaches can't read an annotation it finds (the banner). */
  problem(declaration: FunctionDeclaration, typeArguments: Substitution) {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    const [unread] = this.#decided(declaration, typeArguments).flatMap((query) => {
      const annotation = unreadType(readers, query, checker);
      return annotation === undefined ? [] : [{ annotation, asked: query.asked }];
    });
    return (
      unread &&
      ((at: AnchoredSpan) =>
        checkerDiagnostics.annotationIntoSeveral(
          at,
          declaredFunctionName(declaration),
          typeText(unread.annotation),
          typeText(unread.asked),
        ))
    );
  }

  /**
   * The calls the witnesses of the annotations `declaration`'s reads take carry into the `any`
   * types asked for: a read converts each annotation as code converts a value, in no body.
   */
  carried(declaration: FunctionDeclaration, typeArguments: Substitution): readonly FunctionCall[] {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    return this.#decided(declaration, typeArguments).flatMap((query) =>
      annotationsRead(readers, query).flatMap(({ type }) => {
        const fit = checker.fitOf(type, query.asked);
        return fit === undefined
          ? []
          : conversionsOf(checker, { from: type, into: query.asked, fit }).flatMap(
              (conversion) => callsPutIn(checker, conversion) ?? [],
            );
      }),
    );
  }

  /** Each read `declaration` reaches whose types `typeArguments` decide, once per field. */
  #decided(declaration: FunctionDeclaration, typeArguments: Substitution) {
    const { typeRules } = this.#checker;
    const concrete = (type: Type) => substitute(type, typeArguments, typeRules);
    return this.#reads(declaration)
      .flatMap((read) => perField(concreteQuery(read, concrete)))
      .filter(isDecided);
  }
}

/** The read `declaration` itself is, the prelude's `annotations` asking of its type parameters. */
function ownReads(
  checker: CheckerContext,
  declaration: FunctionDeclaration,
): readonly AnnotationQuery[] {
  const parameters = typeParametersOf(declaration.typeParameters).map(parameterType);
  return readBy(checker, declaration) === 'every' ? [annotationQuery('every', parameters)] : [];
}

/** `query` once per field its key ranges over (the banner); itself where its key ranges over none. */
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
