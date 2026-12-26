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

import type { EntryTable } from '../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { Annotation } from '../../../syntax/items.ts';
import type { CheckerContext, CheckerNote } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import { instanceSubstitution } from '../../surface/declared/annotations/annotation-answers.ts';
import {
  type CheckedAnnotation,
  canAnnotate,
  type ReadAt,
} from '../../surface/declared/annotations/checked-annotation.ts';
import type {
  CheckedClean,
  CleanQuestions,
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
import { literalValue } from '../computed-values/literal-value.ts';
import { localsNamedIn, namesTypeParameterIn } from './closed-value.ts';

/** What the run of the value `owner` owns, of `module`, asks `checker` of the code it reaches. */
type CleanOf = (checker: CheckerContext, module: ModuleId, owner: ValueOwner) => CheckedClean;

/** What computing a value reads: the checker, and the clean check its composition root gives. */
interface Computing {
  readonly checker: CheckerContext;
  readonly cleanOf: CleanOf;
  /** How many times an entry of an annotation stood in for itself so far (`cyclicAt`). */
  readonly stoodIn?: () => number;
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

/**
 * An annotation's value: one for every instance of what it stands on, the types it names its
 * declaration's type parameters where it names them, each made the instance's at a read; or, where
 * computing it needs those type parameters closed, one per closed instantiation of its
 * declaration, computed there (`annotationValueAt`).
 */
type AnnotationValue =
  | { readonly kind: 'shared'; readonly form: ConstantForm }
  | { readonly kind: 'perInstance' };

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

/** The value of `valued`, an annotation of `type`; undefined once what it can't be is reported. */
function annotationValue(
  computing: Computing,
  valued: Valued,
  type: NominalType,
): AnnotationValue | undefined {
  const { checker } = computing;
  const { module, node, checked } = valued;
  if (checker.fieldsOf(type)?.length === 0) {
    return { kind: 'shared', form: { kind: 'struct', type, fields: [] } };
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
    return form && { kind: 'shared', form };
  }
  // Naming a type parameter, it is literal data, whose types each instance makes its own, or a
  // value only a closed instantiation computes: a lambda among it, code an instance owns.
  const literal = literalValue(checker, node.value, { module, body: checked, owner: undefined });
  return literal === undefined ? { kind: 'perInstance' } : { kind: 'shared', form: literal };
}

/**
 * The value of `valued`, computed per instantiation, at `of`, the closed instance of the
 * declaration it stands on; undefined once its failure is reported.
 */
function annotationValueAt(
  computing: Computing,
  valued: Valued,
  of: NominalType,
): ConstantForm | undefined {
  const checked = valued.checked.instantiated(instanceSubstitution(of), computing.checker);
  return formOf(computing, { ...valued, checked }, of);
}

/** `valued`'s value, closed at `of` where it is computed per instantiation, holding no `any`. */
function formOf(
  { checker, cleanOf, stoodIn = () => 0 }: Computing,
  { module, node, checked }: Valued,
  of: NominalType | undefined,
): ConstantForm | undefined {
  const owner = { kind: 'annotation', module, annotation: node, ...(of && { of }) } as const;
  const clean = untilStoodIn(cleanOf(checker, module, owner), stoodIn);
  const form = computedValue(checker, { owner, module, body: checked }, clean);
  if (form !== undefined && [...formsIn(form)].some((part) => part.kind === 'any')) {
    checker.report(module, checkerDiagnostics.annotationHoldsAny(node.value.span));
    return undefined;
  }
  return form;
}

/** Whether two computations of an annotation give it the same value, or both none. */
function sameAnnotationValue(
  first: AnnotationValue | undefined,
  second: AnnotationValue | undefined,
): boolean {
  if (first === undefined || second === undefined) {
    return first === second;
  }
  return first.kind === 'shared'
    ? second.kind === 'shared' && sameForm(first.form, second.form)
    : second.kind === 'perInstance';
}

/**
 * `clean`, answering no once an annotation's entry stood in for itself after it was made: the run
 * has come back to a value being computed, so what it checked since rests on a stand-in, and
 * lowering it would meet code half checked. The value's owner reports the cycle (`reachedChecking`).
 */
function untilStoodIn(clean: CheckedClean, stoodIn: () => number): CheckedClean {
  const before = stoodIn();
  const isCyclic = () => stoodIn() !== before;
  const guarded = (questions: CleanQuestions): CleanQuestions => ({
    named: (module, node) => !isCyclic() && questions.named(module, node),
    read: (module, node) => !isCyclic() && questions.read(module, node),
  });
  return {
    ...guarded(clean),
    ownSoFar: () => !isCyclic() && clean.ownSoFar(),
    reachedChecking: () => isCyclic() || clean.reachedChecking(),
    shared: () => guarded(clean.shared()),
  };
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
  readonly #values: EntryTable<CheckerNote, Annotation, AnnotationValue | undefined, NominalTyped>;
  /**
   * The value of each annotation computed per instantiation, at each closed instance of its
   * declaration asked for, by the instance's key and the annotation's place among its item's.
   */
  readonly #instances: EntryTable<CheckerNote, string, ConstantForm | undefined, AtInstance>;

  /** How many times an entry of an annotation stood in for itself (`untilStoodIn`). */
  #stoodIn = 0;

  /** Notes that an entry of an annotation stood in for itself. */
  readonly stoodIn = (): void => {
    this.#stoodIn += 1;
  };

  constructor(given: ValueSeams) {
    const seams = { ...given, stoodIn: () => this.#stoodIn };
    const { checker, bodies } = seams;
    this.#checker = checker;
    const valued = (node: Annotation, module: ModuleId) => ({
      module,
      node,
      checked: bodies.final(node, module),
    });
    this.#values = checker.entries.table({
      name: 'annotation values',
      compute: (node: Annotation, { module, type }: NominalTyped) =>
        annotationValue(seams, valued(node, module), type),
      equal: sameAnnotationValue,
      cyclic: cyclicAt(checker, (node, { module }) => ({ node, module }), this.stoodIn),
    });
    this.#instances = checker.entries.table({
      name: 'annotation values at instances',
      compute: (_key: string, { node, of }: AtInstance) =>
        annotationValueAt(seams, valued(node, of.entity.module), of),
      cyclic: cyclicAt(
        checker,
        (_key, { node, of }) => ({ node, module: of.entity.module }),
        this.stoodIn,
      ),
    });
  }

  /** `annotation`'s value: one every instance shares, or that each instance computes its own. */
  of({ node, module, type }: CheckedAnnotation): AnnotationValue | undefined {
    return this.#values.get(node, { module, type });
  }

  /** `annotation`'s value as written, or `at` an instance (`AnnotationQueries.valueAt`). */
  at(annotation: CheckedAnnotation, at: ReadAt | undefined): ConstantForm | undefined {
    const value = this.of(annotation);
    if (value?.kind === 'shared') {
      return at === undefined ? value.form : withTypesMapped(value.form, at.concrete);
    }
    if (value === undefined || at === undefined) {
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
  stoodIn: () => void,
) {
  return {
    standIn: (): undefined => {
      stoodIn();
      // The cycle's answer: no value.
      return undefined;
    },
    reportMember: (key: Key, context: Context) => {
      const { node, module } = written(key, context);
      checker.report(module, checkerDiagnostics.annotationCycle(node.span));
    },
  };
}

/** Where an annotation is written, and the struct type it is checked to. */
type NominalTyped = Pick<CheckedAnnotation, 'module' | 'type'>;
