/**
 * A call of the prelude's `annotation` or `annotations` as its code runs it (§5.5): what the call's
 * type arguments decide in the instance and field loop pass being written, never a run-time lookup,
 * so a loop re-rolled at run time or instances folded into one entry read it as any constant they
 * differ in (tables/folding/operands.ts). Checking only types the call; its value is known once the
 * subject and the key are concrete, as they are here, laid out: `annotation`'s one constant
 * (`annotationForm`, `none` included); `annotations`' an array of each annotation read
 * (`annotationsRead`), a constant of its own type fitted into the type asked for as code fits any
 * value (`fittedIn`), so an `any` type takes its members as it does from any conversion.
 */

import type { Register } from '../../../definition/operands.ts';
import {
  type AnnotationQuery,
  type AnswerReaders,
  annotationForm,
  annotationsRead,
  concreteQuery,
} from '../../checker/surface/declared/annotations/annotation-answers.ts';
import type { Type } from '../../checker/types/type/index.ts';
import type { AnchoredSpan } from '../../syntax/tree/positions.ts';
import type { FunctionContext } from '../context.ts';
import { fittedIn } from '../functions/fits/index.ts';
import { constantValue } from '../tables/constants.ts';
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
    fieldsOf: declared.fieldsOf,
    concreteIn: declared.concreteIn,
  };
  const asked = concreteQuery(query, (each) => concreteType(context, each));
  if (asked.read === 'one') {
    const form = annotationForm(readers, asked, type);
    return context.constant(constantValue(context, form), type, span);
  }
  const { code, tables } = context;
  const elements = annotationsRead(readers, asked).map(({ form, type: own }) => {
    const register = context.constant(constantValue(context, form), own, span);
    const value = fittedIn(context, { register, type: own }, asked.asked, span);
    return { value: code.take(value, span), spread: false };
  });
  const dst = code.allocate(tables.types.reference(type));
  code.emit({ kind: 'array', span, dst, elements });
  return dst;
}
