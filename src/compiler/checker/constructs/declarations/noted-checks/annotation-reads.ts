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
 * - A function's reads, and what an instantiation decides of them, are the chains'
 *   (../expansion/chains/decided-reads.ts).
 * - A read converts each annotation it takes into the type asked for, as code converts a value,
 *   in no body: the witnesses one carries into an `any` are instantiated where the read is
 *   decided (`carried`), with those of every value the instantiation puts into an `any` with no
 *   code writing it, unless following them isn't done (../expansion/chains/instance-chains.ts):
 *   an endless instantiation reported there as a function calling itself so is (5111), one past
 *   a chain's budget as itself (5146).
 * - **A value only the instantiation closes is computed here** (`computeValues`): an annotation
 *   naming its declaration's type parameters is computed per closed instantiation, so its
 *   failure is reported, at the annotation, where a read first decides its types, never while
 *   code is lowered.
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
  computeRead,
  unreadType,
  writtenReaders,
} from '../../../surface/declared/annotations/annotation-answers.ts';
import type { Substitution } from '../../../types/parts/substitution.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { parameterType } from '../../../types/type/index.ts';
import { chainEndDiagnostic } from '../expansion/chains/chain-budget.ts';
import type { InstanceChains } from '../expansion/chains/instance-chains.ts';
import type { Instance } from '../expansion/chains/left-conversions.ts';
import type { InstantiationCheck } from './instantiation-check.ts';

/** What a function's reads make of an instantiation: its first failure, or what they carry. */
interface Reading {
  readonly problem: ((at: AnchoredSpan) => Diagnostic<AnchoredSpan>) | undefined;
  readonly carried: readonly FunctionCall[];
}

export class AnnotationReads implements InstantiationCheck {
  readonly #checker: CheckerContext;
  readonly #chains: InstanceChains;

  /** `chains` gives what an instantiation decides and carries, and follows it. */
  constructor(checker: CheckerContext, chains: InstanceChains) {
    this.#checker = checker;
    this.#chains = chains;
  }

  /** That a read `declaration` reaches can't read an annotation it finds (the banner). */
  problem(declaration: FunctionDeclaration, typeArguments: Substitution) {
    return this.reading(instanceAt(declaration, typeArguments)).problem;
  }

  /**
   * Computes the values the reads `declaration` reaches find that only `typeArguments` close (the
   * banner): asked once the instantiation is judged sound, since computing one runs code.
   */
  computeValues(declaration: FunctionDeclaration, typeArguments: Substitution): void {
    const readers = writtenReaders(this.#checker);
    for (const { decided } of this.#chains.reads.decided(instanceAt(declaration, typeArguments))) {
      computeRead(readers, decided);
    }
  }

  /**
   * What `call`'s function's reads make of its type arguments (the banner): the first thing one
   * fails, or the calls the values it puts into an `any` with no code writing them carry there.
   */
  reading(call: Instance): Reading {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    const [unread] = this.#chains.reads.decided(call).flatMap(({ decided }) => {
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
    const { carried, end } = this.#chains.followed(call);
    return end === undefined
      ? { problem: undefined, carried }
      : { problem: (at) => chainEndDiagnostic(end, at, name), carried: [] };
  }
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
