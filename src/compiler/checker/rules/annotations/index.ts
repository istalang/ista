/**
 * Annotations (§5.5): struct values computed at compile time, attached to fields, functions, struct
 * declarations, constants and statements. ProgramChecker composes this unit; each item's
 * annotations are checked once, on first demand: by its declaration's check, which asks for
 * those on its bodies' statements too (constructs/declarations/declaration-annotations.ts), the
 * boundary's forms or lowering. What they are checked against depends on the item alone: a
 * field's on its type as declared, whatever instance of its struct asks, and an annotation's
 * value is checked on its own.
 *
 * - An annotation is checked as a value of its own in its module, and computed as a top-level
 *   constant is (rules/computed-values/), so the two can't disagree on what compile time
 *   computes. A value that isn't a struct is no annotation.
 * - What an annotation means decides where it may stand, and none on an anonymous struct's field,
 *   which has no declaration to carry one (§5.5): the json module's on fields (`@JsonSkip` only on
 *   a field with a declared initializer or a default witness for its type,
 *   rules/boundary/json-forms.ts; `@JsonBigInt` only on an `Int`), `@Waypoint` on a statement that
 *   waits, `@BlocksRelease` only beside `@Warn`, `@Suite` on a function (rules/testing/index.ts
 *   says which), `lifetimes`' `@Holds` on an extern struct and `@HoldsAlive` on an extern function, both
 *   of the std's only, since a host keeps no language values and other code shows what it holds
 *   (rules/lifetimes/type-facts/externs.ts reads them), and any other struct on fields, functions, struct declarations and constants, extern
 *   ones included, kept for tools. The same annotation twice on one item says nothing new, so it
 *   is an error.
 * - A field's and a function's annotations have their values computed once for the declaration,
 *   whatever instance asks, so they name none of its type parameters; a struct's or an enum's
 *   declaration's, answered at each instance, may (`@Holds<T>`), computed there where it needs
 *   them closed (`valueAt`).
 * - Fields of one struct or variant that end up with the same JSON name are reported where they
 *   are declared, since the clash is in the declaration whether or not the type ever crosses.
 */

import type { Diagnostic } from '../../../../foundation/diagnostics/diagnostic.ts';
import type { WellKnownDeclaration } from '../../../../foundation/language/well-known/index.ts';
import { sameItems } from '../../../../foundation/structures/equality.ts';
import type { EntryTable } from '../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import {
  type GenericDeclaration,
  isGenericDeclaration,
} from '../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import { nameDeclaredBy } from '../../../syntax/declared-names.ts';
import type { Annotatable, Annotation } from '../../../syntax/items.ts';
import type { Statement } from '../../../syntax/statements/index.ts';
import type { NodeOf } from '../../../syntax/tree/node.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { AnnotationChecks, CheckerNote } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import {
  type AnnotationPlace,
  type CheckedAnnotation,
  declarationPlace,
  type Known,
  known,
  type ReadAt,
  statementPlace,
} from '../../surface/declared/annotations/checked-annotation.ts';
import type { CompileTimeFacts } from '../../surface/declared/annotations/compile-time-facts.ts';
import type { ConstantForm } from '../../surface/declared/constants/constant-form.ts';
import { sameNormalFormSpelled } from '../../types/parts/spellings.ts';
import { namedValues } from '../../types/type/fields/field-order.ts';
import type { FieldMember, NominalType } from '../../types/type/index.ts';
import { namesTypeParameterIn } from './closed-value.ts';
import { compileTimeFacts } from './compile-time.ts';
import { fieldPlaceOf } from './field-places.ts';
import { isHint, placeholdersOf } from './hints/table.ts';
import { unknownPlaceholder } from './hints/templates.ts';
import { annotationTypeHead } from './named.ts';
import { type Placed, type PlaceFacts, placements, placeText } from './placements.ts';
import { AnnotationValues, annotationType, cyclicAt, type ValueSeams } from './value.ts';

/** What ProgramChecker gives the unit: each annotation's value, checked as a value of its own. */
type AnnotationSeams = ValueSeams;

export class Annotations implements AnnotationChecks {
  readonly #seams: AnnotationSeams;
  readonly #checked: EntryTable<
    CheckerNote,
    Annotatable & NodeOf<string>,
    readonly CheckedAnnotation[],
    { readonly module: ModuleId; readonly place: AnnotationPlace }
  >;
  /** Each annotation as checked: its type, or none after reporting why it is no annotation. */
  readonly #typed: EntryTable<CheckerNote, Annotation, CheckedAnnotation | undefined, ModuleId>;
  /** Each annotation's value, entries apart from its type (value.ts). */
  readonly #values: AnnotationValues;
  readonly compileTimeFacts: CompileTimeFacts;

  constructor(seams: AnnotationSeams) {
    this.#seams = seams;
    this.compileTimeFacts = compileTimeFacts(seams.checker);
    this.#checked = seams.checker.entries.table({
      name: 'annotations',
      compute: (item, { module, place }) => this.#check(module, item, place),
      // A hint's placeholders are read off its value, whose run may read the annotations being
      // checked: a cycle that value is on too, and reports (`cyclicAt`).
      cyclic: { standIn: (): readonly CheckedAnnotation[] => [] },
      equal: sameItems(
        (first, second) =>
          first.node === second.node && sameNormalFormSpelled(first.type, second.type),
      ),
    });
    this.#typed = seams.checker.entries.table({
      name: 'annotation types',
      compute: (node: Annotation, module: ModuleId) => {
        const checked = seams.bodies.final(node, module);
        const type = annotationType(seams.checker, { module, node, checked });
        return type && { node, module, type };
      },
      cyclic: cyclicAt(seams.checker, (node, module) => ({ node, module })),
    });
    this.#values = new AnnotationValues(seams);
  }

  /** The annotations on `item` of `module`, standing at `place`, checked once. */
  of(
    module: ModuleId,
    item: Annotatable & NodeOf<string>,
    place: AnnotationPlace,
  ): readonly CheckedAnnotation[] {
    return this.#checked.get(item, { module, place });
  }

  /** The checking of `annotation`'s value: what its run lowers, so it never asks for the value. */
  bodyOf(module: ModuleId, annotation: Annotation): CheckedBody {
    return this.#seams.bodies.final(annotation, module);
  }

  valueAt(annotation: CheckedAnnotation, at?: ReadAt): ConstantForm | undefined {
    return this.#values.at(annotation, at);
  }

  /**
   * Checks the annotations on `item` of `module`, standing at `place`, and computes the value of
   * each that is one for every instance, so what its run can't give is reported though nothing
   * reads it: the check of the item's own annotations (constructs/declarations/).
   */
  check(module: ModuleId, item: Annotatable & NodeOf<string>, place: AnnotationPlace): void {
    for (const annotation of this.of(module, item, place)) {
      this.#values.of(annotation);
    }
  }

  /** Which of the toolchain's own annotations `annotation` is; undefined for any other struct. */
  knownOf(annotation: CheckedAnnotation): Known | undefined {
    const { checker } = this.#seams;
    return (Object.keys(known) as Known[]).find((name) => {
      const entity = checker.wellKnownEntity(known[name]);
      return entity !== undefined && entity === annotation.type.entity;
    });
  }

  /**
   * The annotations on `field`, checked where it is declared, against its type there whatever
   * instance asks; none for one no field declares.
   */
  ofField(field: FieldMember): readonly CheckedAnnotation[] {
    return isAnnotated(field)
      ? this.of(field.declared.module, field.declared.node, { kind: 'field' })
      : [];
  }

  ofDeclarationOf({ entity }: NominalType): readonly CheckedAnnotation[] {
    const { module, declaration } = entity;
    return this.of(module, declaration, declarationPlace(declaration));
  }

  /** The name a field has in JSON (§17.4): its `@JsonName`, or its own. */
  jsonNameOf(field: FieldMember): string {
    return this.#textOf(this.#knownOn(field, 'jsonName'), 'name') ?? field.name;
  }

  /** The name `statement`'s `@Waypoint` gives where it waits (§18); undefined without one. */
  waypointOf(module: ModuleId, statement: Statement): string | undefined {
    const standing = { module, item: statement, place: statementPlace(statement) };
    return this.#textOf(this.#namedAt(standing, known.waypoint), 'label');
  }

  suiteTitleOf(_module: ModuleId, declaration: FunctionDeclaration): string | undefined {
    const suite = this.namedOn(declaration, known.suite);
    return suite === undefined ? undefined : this.textsOf(suite).get('title');
  }

  /**
   * Its head first, as `carries` reads it, so a function without the annotation computes no
   * value; one whose value has a mistake, reported there, reads as the bare annotation.
   */
  compileTimeOf(declaration: FunctionDeclaration): boolean | undefined {
    const mark = this.carries(declaration, 'compileTime')
      ? this.namedOn(declaration, known.compileTime)
      : undefined;
    if (mark === undefined) {
      return undefined;
    }
    const runs = this.#fieldValuesOf(mark).get('runs');
    return !(runs?.kind === 'primitive' && runs.value === false);
  }

  /** The String fields of `annotation`, by name. */
  textsOf(annotation: CheckedAnnotation): ReadonlyMap<string, string> {
    return new Map(
      [...this.#fieldValuesOf(annotation)].flatMap(([name, value]) => {
        const text = textOf(value);
        return text === undefined ? [] : [[name, text] as const];
      }),
    );
  }

  /** The values `annotation` gives its struct's fields, by name; none for a value with a mistake. */
  #fieldValuesOf(annotation: CheckedAnnotation): ReadonlyMap<string, ConstantForm> {
    const form = this.valueAt(annotation);
    return form?.kind === 'struct'
      ? namedValues(this.#seams.checker.fieldsOf(annotation.type) ?? [], form.fields)
      : new Map();
  }

  /**
   * Whether `declaration` carries the toolchain's annotation `name` where it means something, read
   * from the annotation's struct head alone (`annotationTypeHead`), never its value: what a body's
   * check asks of an annotation that changes what compiles (`@MustUse`), so checking a body never
   * computes an annotation, and a hint's text is read only once the module is checked (hints/).
   */
  carries(declaration: GenericDeclaration, name: Known): boolean {
    const module = this.#seams.checker.moduleOf(declaration);
    return this.#carriesOn(
      { module, item: declaration, place: declarationPlace(declaration) },
      name,
    );
  }

  /** Whether `item`, standing at `place`, carries `name` where it means something (`carries`). */
  #carriesOn(standing: Omit<Standing, 'found'>, name: Known): boolean {
    const { checker } = this.#seams;
    const { module, item, place } = standing;
    const wanted = checker.wellKnownEntity(known[name]);
    return (
      wanted !== undefined &&
      placements[name](place, this.#facts(standing)) === undefined &&
      (item.annotations ?? []).some(
        (node) => annotationTypeHead(checker, module, node.value) === wanted,
      )
    );
  }

  namedOn(
    declaration: GenericDeclaration,
    knownType: WellKnownDeclaration,
  ): CheckedAnnotation | undefined {
    const module = this.#seams.checker.moduleOf(declaration);
    const place = declarationPlace(declaration);
    return this.#namedAt({ module, item: declaration, place }, knownType);
  }

  /**
   * The annotation of the toolchain's type `knownType` on `standing`'s item, where it may stand
   * there; chosen by its struct head alone (`annotationTypeHead`), so no other annotation of the
   * item is checked or computed for it: a body's check deriving a codec reads `@JsonName` and
   * nothing of the annotations beside it.
   */
  #namedAt(
    standing: Omit<Standing, 'found'>,
    knownType: WellKnownDeclaration,
  ): CheckedAnnotation | undefined {
    const { checker } = this.#seams;
    const { module, item } = standing;
    const wanted = checker.wellKnownEntity(knownType);
    if (wanted === undefined) {
      return undefined;
    }
    for (const node of item.annotations ?? []) {
      const head = annotationTypeHead(checker, module, node.value);
      if (head === undefined || head === wanted) {
        const annotation = this.#typed.get(node, module);
        const isIt = annotation?.type.entity === wanted;
        if (isIt && this.#problem(annotation, { ...standing, found: [] }) === undefined) {
          return annotation;
        }
      }
    }
    return undefined;
  }

  /** The String field `field` of `annotation`, if both are there. */
  #textOf(annotation: CheckedAnnotation | undefined, field: string): string | undefined {
    return annotation === undefined ? undefined : this.textsOf(annotation).get(field);
  }

  /** Whether a field carries the toolchain's annotation `name`. */
  fieldHas(field: FieldMember, name: Known): boolean {
    return this.#knownOn(field, name) !== undefined;
  }

  checkFields(fields: readonly FieldMember[]): void {
    const names = new Set<string>();
    for (const field of fields) {
      const { declared } = field;
      if (isAnnotated(field)) {
        this.check(field.declared.module, field.declared.node, { kind: 'field' });
      }
      const name = this.jsonNameOf(field);
      if (names.has(name) && declared !== undefined) {
        this.#seams.checker.report(
          declared.module,
          checkerDiagnostics.jsonNameClash(nameDeclaredBy(declared.node).span, name),
        );
      }
      names.add(name);
    }
  }

  #knownOn(field: FieldMember, name: Known): CheckedAnnotation | undefined {
    if (!isAnnotated(field)) {
      return undefined;
    }
    const { module, node } = field.declared;
    const place = fieldPlaceOf(this.#seams.checker, module, node);
    return place && this.#namedAt({ module, item: node, place }, known[name]);
  }

  #check(
    module: ModuleId,
    item: Annotatable & NodeOf<string>,
    place: AnnotationPlace,
  ): readonly CheckedAnnotation[] {
    const found: CheckedAnnotation[] = [];
    const placed = place.kind === 'field' ? fieldPlaceOf(this.#seams.checker, module, item) : place;
    if (placed === undefined) {
      return found;
    }
    for (const node of item.annotations ?? []) {
      const annotation = this.#typed.get(node, module);
      const problem =
        annotation === undefined
          ? undefined
          : this.#problem(annotation, { found, place: placed, module, item });
      if (problem !== undefined) {
        this.#seams.checker.report(module, problem);
      } else if (annotation !== undefined) {
        found.push(annotation);
      }
    }
    return found;
  }

  /**
   * Why `annotation` doesn't belong on `item`, at `place`, in a std module or not, after those
   * `found` there already.
   */
  #problem(
    annotation: CheckedAnnotation,
    standing: Standing,
  ): Diagnostic<AnchoredSpan> | undefined {
    const { found, place, item } = standing;
    const { node, type } = annotation;
    const name = type.entity.declaration.name.text;
    if (found.some((earlier) => earlier.type.entity === type.entity)) {
      return checkerDiagnostics.repeatedAnnotation(node.span, name);
    }
    const toolchains = this.knownOf(annotation);
    const misplaced = placements[toolchains ?? 'any'](place, this.#facts(standing));
    if (misplaced === 'elsewhere') {
      return checkerDiagnostics.misplacedAnnotation(node.span, name, placeText(place));
    }
    if (misplaced !== undefined) {
      return misplaced(node.span);
    }
    if (toolchains !== undefined && isHint(toolchains) && isGenericDeclaration(item)) {
      return this.#templateProblem(annotation, placeholdersOf(item));
    }
    return this.#openProblem(annotation, standing, toolchains);
  }

  /**
   * Why `annotation`, naming a type parameter, can't stand where it does: nothing closes it there.
   * A field's and a function's are read as declared, whatever instance asks; one computed per
   * instantiation needs a struct or an enum to be instantiated, and the toolchain reads its own
   * as declared too.
   */
  #openProblem(
    annotation: CheckedAnnotation,
    { place, module }: Standing,
    toolchains: Known | undefined,
  ): Diagnostic<AnchoredSpan> | undefined {
    const { node, type } = annotation;
    if (!namesTypeParameterIn(this.#seams.checker, module, node)) {
      return undefined;
    }
    const name = type.entity.declaration.name.text;
    const refused = (where: string) =>
      checkerDiagnostics.annotationOfInstances(node.span, name, where);
    const text = placeText(place);
    if (place.kind !== 'struct' && place.kind !== 'enum') {
      return refused(text);
    }
    // Naming a type parameter, its value is read from its syntax or left to each instance: no run.
    const perInstance = this.#values.of(annotation)?.kind === 'perInstance';
    return perInstance && toolchains
      ? refused(`${text}, which the toolchain reads as declared,`)
      : undefined;
  }

  /** What a placement reads beyond the place, for `standing`'s item. */
  #facts(standing: Omit<Standing, 'found'>): PlaceFacts {
    const { checker } = this.#seams;
    return {
      maySkip: (field) =>
        field.type.kind === 'error' || checker.json.skippedValueOf(field) !== undefined,
      isStd: checker.isStd(standing.module),
      carries: (name) => this.#carriesOn(standing, name),
    };
  }

  /** The first placeholder of a hint's texts naming none of `names` (§5.5), reported. */
  #templateProblem(
    annotation: CheckedAnnotation,
    names: readonly string[],
  ): Diagnostic<AnchoredSpan> | undefined {
    for (const text of this.textsOf(annotation).values()) {
      const unknown = unknownPlaceholder(text, names);
      if (unknown !== undefined) {
        const name = annotation.type.entity.declaration.name.text;
        return checkerDiagnostics.unknownPlaceholder(annotation.node.span, name, unknown, names);
      }
    }
    return undefined;
  }
}

/**
 * A field a declaration annotates as a field: none of an anonymous struct's, and a getter
 * requirement written as a getter is annotated as a function, and checked as one.
 */
function isAnnotated(field: FieldMember): field is FieldMember & {
  readonly declared: NonNullable<FieldMember['declared']>;
} {
  const { declared } = field;
  return !(
    declared === undefined ||
    declared.node.kind === 'FunctionDeclaration' ||
    (declared.kind === 'structural' && declared.node.kind === 'DeclaredField')
  );
}

/** Where an annotation stands, as its check reads it. */
interface Standing {
  /** The annotations before it on the same item. */
  readonly found: readonly CheckedAnnotation[];
  readonly place: Placed;
  readonly module: ModuleId;
  readonly item: Annotatable & NodeOf<string>;
}

/** The String `form` is; undefined for any other value. */
function textOf(form: ConstantForm): string | undefined {
  return form.kind === 'primitive' && typeof form.value === 'string' ? form.value : undefined;
}
