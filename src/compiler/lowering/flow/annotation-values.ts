/**
 * A call of the prelude's `annotation` or `annotations` as its code runs it (§5.5): what the call's
 * type arguments decide in the instance and field loop pass being written, never a run-time lookup,
 * so a loop re-rolled at run time or instances folded into one entry read it as any constant they
 * differ in (tables/folding/operands.ts). Checking only types the call; its value is known once the
 * subject and the key are concrete, as they are here, laid out: `annotation`'s one constant
 * (`annotationForm`, `none` included); `annotations`' an array of each annotation read
 * (`annotationsRead`), a constant of its own type fitted into the type asked for as code fits any
 * value (`fittedIn`), so an `any` type takes its members as it does from any conversion, and no
 * conversion has a second home. Which annotations a query reads is the checker's
 * (annotation-answers.ts); the values are made here, their only reader.
 *
 * - One `annotations` can't read, converting into several members of a union, was refused where
 *   the read is instantiated (5962), so meeting one here is a broken invariant, never an
 *   annotation left out.
 * - One with no value, its run failed or on a cycle, is an error reported at it, so no code
 *   reading it is written (`LoweredMistake`).
 * - A declared struct's or enum's `TypeName` is its name as written, its module and type
 *   arguments left out.
 */

import type { Register } from '../../../definition/operands.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import {
  type AnswerReaders,
  annotationsChosen,
  isTypeNameRead,
  unreadType,
  writtenValue,
} from '../../checker/surface/declared/annotations/annotation-answers.ts';
import {
  type AnnotationQuery,
  concreteQuery,
} from '../../checker/surface/declared/annotations/annotation-queries.ts';
import type { ConstantForm } from '../../checker/surface/declared/constants/constant-form.ts';
import { unitForm } from '../../checker/surface/declared/constants/literal-forms.ts';
import type { NominalType, Type } from '../../checker/types/type/index.ts';
import { noneType } from '../../checker/types/type/primitives.ts';
import { unfolded } from '../../checker/types/type/recursive-types.ts';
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
  const readers: AnswerReaders = { checker: context.checker, concreteIn: declared.concreteIn };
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

/** An annotation a query reads: its value, and the type it is a value of, both concrete. */
interface AnnotationRead {
  readonly form: ConstantForm;
  readonly type: Type;
}

/**
 * The value a call of `annotation` asking `query` has, of its type `optional` (the call's `A?`),
 * both concrete already: the annotation answering it, or `none`.
 */
function annotationForm(
  readers: AnswerReaders,
  query: AnnotationQuery,
  optional: Type,
): ConstantForm {
  const holder = unfolded(optional);
  if (holder.kind !== 'union') {
    return unreachable(`A call of \`annotation\` is an optional, never a ${holder.kind}.`);
  }
  const [answer] = annotationsRead(readers, query);
  return answer === undefined
    ? { kind: 'member', holder, member: noneType, value: unitForm }
    : { kind: 'member', holder, member: query.asked, value: answer.form };
}

/**
 * The annotations `query`, concrete already, reads, in the order written: the one of the type
 * `annotation` asks for, or every one `annotations`' type takes.
 */
function annotationsRead(
  readers: AnswerReaders,
  query: AnnotationQuery,
): readonly AnnotationRead[] {
  const { asked, subject } = query;
  if (isTypeNameRead(readers, query, asked)) {
    return subject.kind === 'nominal' ? [typeNameOf(asked, subject)] : [];
  }
  return annotationsChosen(readers, query).map((written) => {
    const form = writtenValue(readers, written);
    if (form === undefined) {
      throw new LoweredMistake('An annotation read has no value: its failure is reported at it.');
    }
    return { form, type: written.type };
  });
}

/** `subject`'s `TypeName`, the type `asked`: its declaration's own name. */
function typeNameOf(asked: NominalType, subject: NominalType): AnnotationRead {
  const name: ConstantForm = { kind: 'primitive', value: subject.entity.declaration.name.text };
  return { form: { kind: 'struct', type: asked, fields: [name] }, type: asked };
}
