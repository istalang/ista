/**
 * An annotation's value (§5.5): a struct value of an annotation type, a constant expression
 * computed as a top-level constant's is (rules/computed-values/), any expression a function body
 * may hold.
 *
 * - **A struct with no fields is its type**: nothing to compute, with a type parameter open too
 *   (`@Holds<T>`), so the std's own annotations cost no run.
 * - **A value is closed** (closed-value.ts): it is computed where it is declared, so it names no
 *   variable of a function it stands in (5909).
 * - **One naming a type parameter of the declaration it stands on** is computed once per closed
 *   instantiation (`annotationValueAt`), the request at the owner's closed type arguments. Where
 *   no instantiation closes it, on a field or a function, it is refused (5914, index.ts).
 * - **It holds no value of an `any` type at any depth** (5919).
 */

import type { EntryTable } from '../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { Annotation } from '../../../syntax/items.ts';
import type { CheckerContext, CheckerNote } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import {
  type CheckedAnnotation,
  canAnnotate,
  type ReadAt,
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
import { withTypesMapped } from '../../surface/declared/constants/form-types.ts';
import { typeText } from '../../types/text/type-text.ts';
import type { NominalType } from '../../types/type/index.ts';
import { computedValue } from '../computed-values/index.ts';
import { localsNamedIn, namesTypeParameterIn } from './closed-value.ts';

/** What the run of the value `owner` owns, of `module`, asks `checker` of the code it reaches. */
type CleanOf = (checker: CheckerContext, module: ModuleId, owner: ValueOwner) => CheckedClean;

/** What computing a value reads: the checker, and the clean check its composition root gives. */
interface Computing {
  readonly checker: CheckerContext;
  readonly cleanOf: CleanOf;
}

/** What ProgramChecker gives: `Computing`, and each annotation's value checked as a value of its own. */
export interface ValueSeams extends Computing {
  readonly bodies: { readonly final: (annotation: Annotation, module: ModuleId) => CheckedBody };
}

/** An annotation's value, of `module`, and the checking of it. */
interface Valued {
  readonly module: ModuleId;
  readonly node: Annotation;
  readonly checked: CheckedBody;
}

/** An annotation where it is written. */
type Written = Pick<Valued, 'module' | 'node'>;

/** The struct type `valued` is an annotation of; undefined after reporting why it is none. */
export function annotationType(
  checker: CheckerContext,
  { module, node, checked }: Valued,
): NominalType | undefined {
  const type = checked.result;
  if (type.kind === 'error') {
    return undefined;
  }
  if (type.kind !== 'nominal' || !canAnnotate(type.entity)) {
    checker.report(module, checkerDiagnostics.notAnnotation(node.value.span, typeText(type)));
    return undefined;
  }
  return type;
}

/**
 * Whether the value of `annotation`, of `module`, an annotation of `type`, is computed once per
 * closed instantiation of the declaration it stands on (`annotationValueAt`): it has fields to
 * compute, and names a type parameter only an instance closes.
 */
export function isPerInstance(
  checker: CheckerContext,
  { module, node, type }: Pick<CheckedAnnotation, 'module' | 'node' | 'type'>,
): boolean {
  return checker.fieldsOf(type)?.length !== 0 && namesTypeParameterIn(checker, module, node);
}

/**
 * The value of `valued`, an annotation of `type`, one for every instance of what it stands on;
 * undefined once what it can't be is reported, and where each instance computes its own.
 */
function annotationValue(
  computing: ValueSeams,
  valued: Written,
  type: NominalType,
): ConstantForm | undefined {
  const { checker } = computing;
  const { module, node } = valued;
  if (checker.fieldsOf(type)?.length === 0) {
    return { kind: 'struct', type, fields: [] };
  }
  const locals = localsNamedIn(checker, module, node);
  for (const name of locals) {
    checker.report(module, checkerDiagnostics.annotationNamesLocal(name.span, name.text));
  }
  if (locals.length > 0 || isPerInstance(checker, { module, node, type })) {
    return undefined;
  }
  return formOf(computing, valued, undefined);
}

/**
 * The value of `valued`, computed per instantiation, at `of`, the closed instance of the
 * declaration it stands on; undefined where it names a local, reported with its shared entry, and
 * once its failure is reported.
 */
function annotationValueAt(
  computing: ValueSeams,
  valued: Written,
  of: NominalType,
): ConstantForm | undefined {
  const { checker } = computing;
  return localsNamedIn(checker, valued.module, valued.node).length > 0
    ? undefined
    : formOf(computing, valued, of);
}

/** `valued`'s value, closed at `of` where it is computed per instantiation, holding no `any`. */
function formOf(
  { checker, cleanOf, bodies }: ValueSeams,
  { module, node }: Written,
  of: NominalType | undefined,
): ConstantForm | undefined {
  // The entry reads its value's own checking, so a mistake there is among what it reached
  // (`CheckedClean.ownSoFar`) and nothing of it is lowered.
  bodies.final(node, module);
  const owner = { kind: 'annotation', module, annotation: node, ...(of && { of }) } as const;
  const clean = cleanOf(checker, module, owner);
  const form = computedValue(checker, { owner, module }, clean);
  if (form !== undefined && [...formsIn(form)].some((part) => part.kind === 'any')) {
    checker.report(module, checkerDiagnostics.annotationHoldsAny(node.value.span));
    return undefined;
  }
  return form;
}

/** Whether two computations of an annotation give it the same value, or both none. */
function sameAnnotationValue(
  first: ConstantForm | undefined,
  second: ConstantForm | undefined,
): boolean {
  return first === undefined || second === undefined ? first === second : sameForm(first, second);
}

/** An annotation computed per instantiation, at a closed instance of its declaration. */
interface AtInstance {
  readonly node: Annotation;
  readonly of: NominalType;
}

/**
 * Every annotation's value, entries apart from its type, as a constant's is: computed for the
 * reader that chose the annotation, never for one asking which annotations stand somewhere.
 */
export class AnnotationValues {
  readonly #checker: CheckerContext;
  readonly #values: EntryTable<CheckerNote, Annotation, ConstantForm | undefined, NominalTyped>;
  /**
   * The value of each annotation computed per instantiation, at each closed instance of its
   * declaration asked for, by the instance's key and the annotation's place among its item's.
   */
  readonly #instances: EntryTable<CheckerNote, string, ConstantForm | undefined, AtInstance>;

  constructor(seams: ValueSeams) {
    const { checker } = seams;
    this.#checker = checker;
    this.#values = checker.entries.table({
      name: 'annotation values',
      compute: (node: Annotation, { module, type }: NominalTyped) =>
        annotationValue(seams, { module, node }, type),
      equal: sameAnnotationValue,
      cyclic: cyclicAt(checker, (node, { module }) => ({ node, module })),
    });
    this.#instances = checker.entries.table({
      name: 'annotation values at instances',
      compute: (_key: string, { node, of }: AtInstance) =>
        annotationValueAt(seams, { module: of.entity.module, node }, of),
      cyclic: cyclicAt(checker, (_key, { node, of }) => ({ node, module: of.entity.module })),
    });
  }

  /** `annotation`'s value where every instance shares one, what it can't be reported. */
  shared({ node, module, type }: CheckedAnnotation): ConstantForm | undefined {
    return this.#values.get(node, { module, type });
  }

  /** `annotation`'s value as written, or `at` an instance (`AnnotationQueries.valueAt`). */
  at(annotation: CheckedAnnotation, at: ReadAt | undefined): ConstantForm | undefined {
    const shared = this.shared(annotation);
    if (!isPerInstance(this.#checker, annotation)) {
      return shared && at ? withTypesMapped(shared, at.concrete) : shared;
    }
    if (at === undefined) {
      return undefined;
    }
    const { of } = at;
    const { node } = annotation;
    const place = of.entity.declaration.annotations?.indexOf(node);
    return this.#instances.get(`${this.#checker.typeKeys.typeKey(of)}@${place}`, { node, of });
  }
}

/**
 * How an entry of an annotation stands on a cycle, whichever of its entries it is: its type's, its
 * value's or its value's at an instance. It answers none, and reports the cycle at the annotation
 * `written` finds for it (5961): computing it needs itself, read through `annotation`, or needed by
 * the check of code it runs. Whoever stands in for a running entry reports it, so no cycle is
 * left to another table to report.
 */
export function cyclicAt<Key, Context>(
  checker: Pick<CheckerContext, 'report'>,
  written: (key: Key, context: Context) => Pick<CheckedAnnotation, 'node' | 'module'>,
) {
  return {
    standIn: () => undefined,
    reportMember: (key: Key, context: Context) => {
      const { node, module } = written(key, context);
      checker.report(module, checkerDiagnostics.annotationCycle(node.span));
    },
  };
}

/** Where an annotation is written, and the struct type it is checked to. */
type NominalTyped = Pick<CheckedAnnotation, 'module' | 'type'>;
