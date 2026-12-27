/**
 * What a call of the prelude's `annotation` or `annotations` reads (§5.5), once its type arguments
 * are concrete: decided here alone, for lowering, which writes it per instance and field loop pass,
 * and for a top-level constant computing one (§5.1), so compile time and run time never disagree on
 * it. `annotation`'s value is whole here, a constant form of the call's `A?`; `annotations` gives
 * each annotation it reads as a value of its own type (`annotationsRead`), which its reader
 * converts into the type asked for as it converts any value, so no conversion has a second home.
 *
 * - **`annotation` matches by identity** of the annotation's type, its declaration's type
 *   parameters given the subject's type arguments, with the type asked for: `@Tag<T>` on `Box<T>`
 *   answers `annotation<Tag<Int>, Box<Int>>()`. A field's annotations name none of them (§5.5).
 * - **`annotations` matches by fit**, every annotation whose type converts into the type asked
 *   for, in the order written: an `any` type reads by trait, a struct type those of it.
 * - **A type with no declaration** (a primitive, a union, an anonymous struct) has no annotations:
 *   every query on one has no answer.
 * - **`TypeName`** is no annotation any declaration carries: `annotation` asked of a declared
 *   struct's or enum's declaration, it is that type's name, as written, its module and type
 *   arguments left out; `annotations`, reading what is written, never gives one.
 * - Each reader makes a type concrete its own way (`concreteQuery`'s `concrete`, `concreteIn`):
 *   lowering lays it out, the checker substitutes it as written (`writtenReaders`); the rest is
 *   one path.
 * - **An annotation `annotations` can't read** converts into several members of the union asked
 *   for (`unreadType`): an error where the read's type arguments are decided
 *   (constructs/declarations/noted-checks/annotation-reads.ts), so code never reads one: lowering
 *   throws on one, while compile time, which may compute in code already in error, leaves it out.
 */

import { wellKnown } from '../../../../../foundation/language/well-known/index.ts';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { Checker } from '../../../check.ts';
import { convertsIntoSeveral } from '../../../types/fitting/fit/index.ts';
import { sameNormalForm } from '../../../types/identity/identity.ts';
import {
  noSubstitution,
  type Substitution,
  substitute,
} from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import type { NominalType, Type } from '../../../types/type/index.ts';
import { noneType } from '../../../types/type/primitives.ts';
import { unfolded } from '../../../types/type/recursive-types.ts';
import { wellKnownArguments } from '../../../types/type/well-known.ts';
import type { ConstantForm } from '../constants/constant-form.ts';
import { unitForm } from '../constants/literal-forms.ts';
import type { AnnotationQuery } from './annotation-queries.ts';
import type { CheckedAnnotation } from './checked-annotation.ts';

/** What a reader of answers gives: the checker's annotations, and its own reading of types. */
export interface AnswerReaders {
  readonly checker: Pick<Checker, 'annotations' | 'wellKnownType' | 'fitOf' | 'fieldNamed'>;
  /** `type` made concrete by `substitution`. */
  readonly concreteIn: (substitution: Substitution, type: Type) => Type;
  /** Stops a read of an annotation with no value, a mistake checking reported at it. */
  readonly unread: () => never;
}

/** An annotation a query reads: its value, and the type it is a value of, both concrete. */
export interface AnnotationRead {
  readonly form: ConstantForm;
  readonly type: Type;
}

/**
 * The value a call of `annotation` asking `query` has, of its type `optional` (the call's `A?`),
 * both concrete already: the annotation answering it, or `none`.
 */
export function annotationForm(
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
 * `annotation` asks for, or every one `annotations`' type takes. Each is chosen by its type alone,
 * so only a chosen one's form is made concrete.
 */
export function annotationsRead(
  readers: AnswerReaders,
  query: AnnotationQuery,
): readonly AnnotationRead[] {
  const { asked, subject } = query;
  if (!isTypeNameRead(readers, query, asked)) {
    return chosenOn(readers, query).map((each) => readOf(readers, each));
  }
  return subject.kind === 'nominal' ? [typeNameOf(asked, subject)] : [];
}

/**
 * Computes the value of each annotation `query`, concrete already, reads, where its types are
 * what closes it: one computed per instantiation (rules/annotations/value.ts), whose
 * failure is reported at the annotation. Asked where a read's types are decided, so code reading
 * them never meets one that has none.
 */
export function computeRead(readers: AnswerReaders, query: AnnotationQuery): void {
  if (!isTypeNameRead(readers, query, query.asked)) {
    for (const each of chosenOn(readers, query)) {
      formOf(readers, each);
    }
  }
}

/**
 * Whether `query`, asking for `asked`, asks for the `TypeName` of a declaration, which no
 * annotation written gives.
 */
function isTypeNameRead(
  readers: AnswerReaders,
  { read, target }: AnnotationQuery,
  asked: Type,
): asked is NominalType {
  return read === 'one' && target.kind === 'declaration' && isTypeName(readers.checker, asked);
}

/** The annotations written that `query` reads: by fit for `every`, by identity for `one`. */
function chosenOn(readers: AnswerReaders, query: AnnotationQuery): readonly WrittenAnnotation[] {
  if (query.read === 'every') {
    return annotationsTaken(readers, query);
  }
  const { asked } = query;
  const found = writtenOn(readers, query).find(({ type }) => sameNormalForm(type, asked));
  return found === undefined ? [] : [found];
}

/**
 * The annotations `query`, an `annotations` read concrete already, takes, as written, each with its
 * type made concrete: those converting into the type asked for. One converting into several members
 * of a union fits none: the error `unreadType` finds.
 */
export function annotationsTaken(
  readers: AnswerReaders,
  query: AnnotationQuery,
): readonly WrittenAnnotation[] {
  return writtenOn(readers, query).filter(
    ({ type }) => readers.checker.fitOf(type, query.asked) !== undefined,
  );
}

/**
 * The type of the first annotation `query`, an `annotations` read concrete already, can't read:
 * one converting into several members of the union asked for, none closer, which a value given so
 * is refused for (§4.2, §5.5); undefined where it reads every one.
 */
export function unreadType(
  readers: AnswerReaders,
  query: AnnotationQuery,
  { fitting }: Pick<Checker, 'fitting'>,
): Type | undefined {
  const { asked } = query;
  return writtenOn(readers, query).find(
    ({ type }) =>
      readers.checker.fitOf(type, asked) === undefined && convertsIntoSeveral(fitting, type, asked),
  )?.type;
}

/** The readers of a checker reading types as written: substituted, never laid out. */
export function writtenReaders(
  checker: AnswerReaders['checker'] & Pick<Checker, 'typeRules'>,
): AnswerReaders {
  return {
    checker,
    concreteIn: (substitution, type) => substitute(type, substitution, checker.typeRules),
    unread: () => unreachable('The checker judges a read by its types, and reads no value.'),
  };
}

/**
 * An annotation as written, its type concrete, what makes the types its form names so, and the
 * closed instance of the declaration it stands on; none for a field's, which no instance closes.
 */
export interface WrittenAnnotation {
  readonly annotation: CheckedAnnotation;
  readonly type: Type;
  readonly substitution: Substitution;
  readonly of: NominalType | undefined;
}

/** Every annotation written on what `query` asks of, each with its type made concrete. */
function writtenOn(
  readers: AnswerReaders,
  { subject, target }: AnnotationQuery,
): readonly WrittenAnnotation[] {
  if (target.kind === 'field') {
    return typed(readers, onField(readers, subject, target.key), noSubstitution, undefined);
  }
  if (subject.kind !== 'nominal') {
    return [];
  }
  // A declaration's annotations name its type parameters, given the subject's arguments.
  const written = readers.checker.annotations.ofDeclarationOf(subject);
  return typed(readers, written, instanceSubstitution(subject), subject);
}

/** What makes the type parameters of `instance`'s declaration its type arguments. */
export function instanceSubstitution(instance: NominalType): Substitution {
  return substitutionFor(instance.entity.declaration.typeParameters, instance.arguments);
}

/** The annotations on the field of `struct` that `key`, a literal, names. */
function onField(readers: AnswerReaders, struct: Type, key: Type): readonly CheckedAnnotation[] {
  if (key.kind !== 'literal') {
    return unreachable(`An instantiation makes a field's key a literal, never a ${key.kind}.`);
  }
  // The field alone, by its name: a field's annotations are its declaration's, whatever its type.
  const field =
    typeof key.value === 'string' ? readers.checker.fieldNamed(struct, key.value) : undefined;
  return field === undefined ? [] : readers.checker.annotations.ofField(field.member);
}

function typed(
  readers: AnswerReaders,
  annotations: readonly CheckedAnnotation[],
  substitution: Substitution,
  of: NominalType | undefined,
): readonly WrittenAnnotation[] {
  return annotations.map((annotation) => ({
    annotation,
    type: readers.concreteIn(substitution, annotation.type),
    substitution,
    of,
  }));
}

/**
 * What reading `written` gives. One with no value, its run failed or on a cycle, is an error
 * reported at it, so code reading it is never written (`AnswerReaders.unread`).
 */
function readOf(readers: AnswerReaders, written: WrittenAnnotation): AnnotationRead {
  return { form: formOf(readers, written) ?? readers.unread(), type: written.type };
}

/** The value of `written` as its reader's instance has it (`AnnotationQueries.valueAt`). */
function formOf(
  readers: AnswerReaders,
  { annotation, substitution, of }: WrittenAnnotation,
): ConstantForm | undefined {
  const concrete = (each: Type) => readers.concreteIn(substitution, each);
  // A field's is read as written: no instance closes it, and it names no type to make concrete.
  return readers.checker.annotations.valueAt(annotation, of && { of, concrete });
}

/** `subject`'s `TypeName`, the type `asked`: its declaration's own name. */
function typeNameOf(asked: NominalType, subject: NominalType): AnnotationRead {
  const name: ConstantForm = { kind: 'primitive', value: subject.entity.declaration.name.text };
  return { form: { kind: 'struct', type: asked, fields: [name] }, type: asked };
}

function isTypeName(checker: AnswerReaders['checker'], annotation: Type): boolean {
  return (
    annotation.kind === 'nominal' &&
    wellKnownArguments(checker, wellKnown.typeName, annotation) !== undefined
  );
}
