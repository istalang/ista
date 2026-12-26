/**
 * An annotation's value (§5.5): a struct value of an annotation type, a constant expression
 * computed as a top-level constant's is (rules/computed-values/), any expression a function body
 * may hold.
 *
 * - **A struct with no fields is its type**: nothing to compute, with a type parameter open too
 *   (`@Holds<T>`), so the std's own annotations cost no run.
 * - **A value is closed** (closed-value.ts): it is computed where it is declared, so it names no
 *   variable of a function it stands in (5909).
 * - **One naming a type parameter of the declaration it stands on** is one value for every
 *   instance where it is literal data, the types it names made each instance's at a read; else it
 *   is computed once per closed instantiation (`annotationValueAt`), the request at the owner's
 *   closed type arguments. Where no instantiation closes it, on a field or a function, it is
 *   refused (5914, index.ts).
 * - **It holds no value of an `any` type at any depth** (5919).
 */

import type { ModuleId } from '../../../program/module-ids.ts';
import type { Annotation } from '../../../syntax/items.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import { instanceSubstitution } from '../../surface/declared/annotations/annotation-answers.ts';
import {
  type AnnotationValue,
  type CheckedAnnotation,
  canAnnotate,
} from '../../surface/declared/annotations/checked-annotation.ts';
import type {
  CheckedClean,
  ValueOwner,
} from '../../surface/declared/constants/constant-evaluator.ts';
import {
  type ConstantForm,
  formsIn,
  sameForm,
} from '../../surface/declared/constants/constant-form.ts';
import { typeText } from '../../types/text/type-text.ts';
import type { NominalType } from '../../types/type/index.ts';
import { computedValue } from '../computed-values/index.ts';
import { literalValue } from '../computed-values/literal-value.ts';
import { localsNamedIn, namesTypeParameterIn } from './closed-value.ts';

/** What the run of the value `owner` owns, of `module`, asks `checker` of the code it reaches. */
export type CleanOf = (
  checker: CheckerContext,
  module: ModuleId,
  owner: ValueOwner,
) => CheckedClean;

/** What computing a value reads: the checker, and the clean check its composition root gives. */
interface Computing {
  readonly checker: CheckerContext;
  readonly cleanOf: CleanOf;
}

/** An annotation's value, of `module`, and the checking of it. */
interface Valued {
  readonly module: ModuleId;
  readonly node: Annotation;
  readonly checked: CheckedBody;
}

/** `node`'s value as an annotation, `checked` its body; undefined after reporting why it isn't one. */
export function annotationValue(
  computing: Computing,
  valued: Valued,
): CheckedAnnotation | undefined {
  const { checker } = computing;
  const { module, node, checked } = valued;
  const type = checked.result;
  if (type.kind === 'error') {
    return undefined;
  }
  if (type.kind !== 'nominal' || !canAnnotate(type.entity)) {
    checker.report(module, checkerDiagnostics.notAnnotation(node.value.span, typeText(type)));
    return undefined;
  }
  if (checker.fieldsOf(type)?.length === 0) {
    return { node, type, value: { kind: 'shared', form: { kind: 'struct', type, fields: [] } } };
  }
  const locals = localsNamedIn(checker, module, node);
  for (const name of locals) {
    checker.report(module, checkerDiagnostics.annotationNamesLocal(name.span, name.text));
  }
  if (locals.length > 0) {
    return undefined;
  }
  if (!namesTypeParameterIn(checker, module, node)) {
    const form = formOf(computing, valued, undefined);
    return form && { node, type, value: { kind: 'shared', form } };
  }
  // Naming a type parameter, it is literal data, whose types each instance makes its own, or a
  // value only a closed instantiation computes: a lambda among it, code an instance owns.
  const literal = literalValue(checker, node.value, { module, body: checked, owner: undefined });
  const value =
    literal === undefined
      ? ({ kind: 'perInstance' } as const)
      : ({ kind: 'shared', form: literal } as const);
  return { node, type, value };
}

/**
 * The value of `valued`, computed per instantiation, at `of`, the closed instance of the
 * declaration it stands on; undefined once its failure is reported.
 */
export function annotationValueAt(
  computing: Computing,
  valued: Valued,
  of: NominalType,
): ConstantForm | undefined {
  const checked = valued.checked.instantiated(instanceSubstitution(of), computing.checker);
  return formOf(computing, { ...valued, checked }, of);
}

/** `valued`'s value, closed at `of` where it is computed per instantiation, holding no `any`. */
function formOf(
  { checker, cleanOf }: Computing,
  { module, node, checked }: Valued,
  of: NominalType | undefined,
): ConstantForm | undefined {
  const owner = { kind: 'annotation', module, annotation: node, ...(of && { of }) } as const;
  const clean = cleanOf(checker, module, owner);
  const form = computedValue(checker, { owner, module, body: checked }, clean);
  if (form !== undefined && [...formsIn(form)].some((part) => part.kind === 'any')) {
    checker.report(module, checkerDiagnostics.annotationHoldsAny(node.value.span));
    return undefined;
  }
  return form;
}

/** Whether two checks of an annotation give it the same value. */
export function sameAnnotationValue(first: AnnotationValue, second: AnnotationValue): boolean {
  return first.kind === 'shared'
    ? second.kind === 'shared' && sameForm(first.form, second.form)
    : second.kind === 'perInstance';
}
