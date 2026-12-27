/**
 * A call of the prelude's `annotation` or `annotations` as its code runs it (§5.5): what the call's
 * type arguments decide in the instance and field loop pass being written, never a run-time lookup,
 * so a loop re-rolled at run time or instances folded into one entry read it as any constant they
 * differ in (tables/folding/operands.ts). Checking only types the call; its value is known once the
 * subject and the key are concrete, as they are here, laid out: `annotation`'s one constant
 * (`annotationForm`, `none` included); `annotations`' an array of each annotation read
 * (`annotationsRead`), a constant of its own type fitted into the type asked for as code fits any
 * value (`fittedIn`), so an `any` type takes its members as it does from any conversion. One it
 * can't read, converting into several members of a union, was refused where the read is
 * instantiated (5962), so meeting one here is a broken invariant, never an annotation left out.
 */

import type { Register } from '../../../definition/operands.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import {
  type AnswerReaders,
  annotationForm,
  annotationsRead,
  unreadType,
} from '../../checker/surface/declared/annotations/annotation-answers.ts';
import {
  type AnnotationQuery,
  concreteQuery,
} from '../../checker/surface/declared/annotations/annotation-queries.ts';
import type { Type } from '../../checker/types/type/index.ts';
import type { AnchoredSpan } from '../../syntax/tree/positions.ts';
import type { FunctionContext } from '../context.ts';
import { LoweredMistake } from '../declared-types.ts';
import { fittedIn } from '../functions/fits/index.ts';
import { constantValue } from '../tables/constants.ts';
import { arrayOf } from '../values/array-values.ts';
import { concreteType } from './variables.ts';

/** The value of `query` in a register of `type`, the call's type as this instance has it. */
export function annotationValue(
  context: FunctionContext,
  query: AnnotationQuery,
  type: Type,
  span: AnchoredSpan,
): Register {
  const { declared } = context.tables;
  const readers: AnswerReaders = {
    checker: context.checker,
    concreteIn: declared.concreteIn,
    unread: () => {
      throw new LoweredMistake('An annotation read has no value: its failure is reported at it.');
    },
  };
  const concrete = concreteQuery(query, (each) => concreteType(context, each));
  if (concrete.read === 'one') {
    const form = annotationForm(readers, concrete, type);
    return context.constant(constantValue(context, form), type, span);
  }
  if (unreadType(readers, concrete, context.checker) !== undefined) {
    return unreachable(
      'An annotation converting into several members of the type asked for is refused where the read is instantiated (5962).',
    );
  }
  const items = annotationsRead(readers, concrete).map(({ form, type: own }) => {
    const register = context.constant(constantValue(context, form), own, span);
    return {
      value: fittedIn(context, { register, type: own }, concrete.asked, span),
      spread: false,
    };
  });
  return arrayOf(context, items, type, span);
}
