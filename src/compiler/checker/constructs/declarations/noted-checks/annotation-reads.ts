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
 *   in no body: the witnesses one carries into an `any` are instantiated where the read is
 *   decided (`carried`), unless following them has no end (annotation-chains.ts), an endless
 *   instantiation reported there as a function calling itself so is (5111).
 * - `annotation` reads by identity, so it has no such case.
 *
 * Rejected: reporting at the read inside the generic function. It would blame a library for the
 * types its caller chose, and need a channel from instantiations back to a body checked once.
 */

import type { Diagnostic } from '../../../../../foundation/diagnostics/diagnostic.ts';
import { typeParametersOf } from '../../../../syntax/declarations/binders.ts';
import { declaredFunctionName } from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import {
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
import type { Conversion } from '../../../types/fitting/any-conversions.ts';
import type { Substitution } from '../../../types/parts/substitution.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { parameterType } from '../../../types/type/index.ts';
import { AnnotationChains, type Instance } from './annotation-chains.ts';
import { closedOverCalls, type InstantiationCheck } from './closed-over-calls.ts';

/** What a function's reads make of an instantiation: its first failure, or what they carry. */
interface Reading {
  readonly problem: ((at: AnchoredSpan) => Diagnostic<AnchoredSpan>) | undefined;
  readonly carried: readonly FunctionCall[];
}

const noReading: Reading = { problem: undefined, carried: [] };

export class AnnotationReads implements InstantiationCheck {
  readonly #checker: CheckerContext;
  readonly #chains: AnnotationChains;

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    const reads = closedOverCalls<AnnotationQuery>(checker, {
      name: 'annotation reads',
      own: (declaration) => ownReads(checker, declaration),
      typesOf: askedTypes,
      mapped: (query, { type }) => concreteQuery(query, type),
      keyedBy: askedTypes,
    });
    this.#chains = new AnnotationChains(checker, reads);
  }

  /** That a read `declaration` reaches can't read an annotation it finds (the banner). */
  problem(declaration: FunctionDeclaration, typeArguments: Substitution) {
    return this.reading(instanceAt(declaration, typeArguments)).problem;
  }

  /** What the reads `call` decides put into an `any`, each annotation into the type asked for. */
  conversionsRead(call: Instance): readonly Conversion[] {
    return this.#chains.conversionsRead(call);
  }

  /**
   * What `call`'s function's reads make of its type arguments (the banner): the first thing one
   * fails, or the calls the annotations they take carry into the `any` types asked for.
   */
  reading(call: Instance): Reading {
    const checker = this.#checker;
    const reads = this.#chains.decided(call);
    if (reads.length === 0) {
      return noReading;
    }
    const readers = writtenReaders(checker);
    const [unread] = reads.flatMap(({ decided }) => {
      const annotation = unreadType(readers, decided, checker);
      return annotation === undefined ? [] : [{ annotation, asked: decided.asked }];
    });
    const name = declaredFunctionName(call.function);
    if (unread !== undefined) {
      const [annotation, asked] = [typeText(unread.annotation), typeText(unread.asked)];
      return {
        problem: (at) => checkerDiagnostics.annotationIntoSeveral(at, name, annotation, asked),
        carried: [],
      };
    }
    const { carried, grows } = this.#chains.followed(call, reads);
    return grows
      ? { problem: (at) => checkerDiagnostics.expandingInstantiation(at, name), carried: [] }
      : { problem: undefined, carried };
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

/** `declaration` at `typeArguments`, as a call instantiating it gives them. */
export function instanceAt(
  declaration: FunctionDeclaration,
  typeArguments: Substitution,
): Instance {
  return {
    function: declaration,
    typeArguments: typeParametersOf(declaration.typeParameters).map(
      (parameter) => typeArguments.get(parameter) ?? parameterType(parameter),
    ),
  };
}
