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
 *   lowering lays it out, the checker substitutes it as written; the rest is one path.
 */

import { wellKnown } from '../../../../../foundation/language/well-known/index.ts';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { Checker } from '../../../check.ts';
import { sameNormalForm } from '../../../types/identity/identity.ts';
import { noSubstitution, type Substitution } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { fieldNamedIn } from '../../../types/type/fields/field-order.ts';
import type { FieldMember, NominalType, Type } from '../../../types/type/index.ts';
import { noneType } from '../../../types/type/primitives.ts';
import { unfolded } from '../../../types/type/recursive-types.ts';
import { wellKnownArguments } from '../../../types/type/well-known.ts';
import type { ResolvedCall } from '../../calls/resolved-call.ts';
import type { ConstantForm } from '../constants/constant-form.ts';
import { withTypesMapped } from '../constants/form-types.ts';
import { unitForm } from '../constants/literal-forms.ts';
import { isLanguageFunction } from '../language-functions.ts';
import type { CheckedAnnotation } from './checked-annotation.ts';

/** What a reader of answers gives: the checker's annotations, and its own reading of types. */
export interface AnswerReaders {
  readonly checker: Pick<Checker, 'annotations' | 'wellKnownType' | 'fitOf'>;
  /** The fields of the struct type `type`; undefined for a type with none declared. */
  readonly fieldsOf: (type: Type) => readonly FieldMember[] | undefined;
  /** `type` made concrete by `substitution`. */
  readonly concreteIn: (substitution: Substitution, type: Type) => Type;
}

/** An annotation a query reads: its value, and the type it is a value of, both concrete. */
export interface AnnotationRead {
  readonly form: ConstantForm;
  readonly type: Type;
}

/** `query` with the types it asks of made concrete by `concrete`. */
export function concreteQuery(
  query: AnnotationQuery,
  concrete: (type: Type) => Type,
): AnnotationQuery {
  const { target } = query;
  return {
    ...query,
    asked: concrete(query.asked),
    subject: concrete(query.subject),
    target: target.kind === 'field' ? { kind: 'field', key: concrete(target.key) } : target,
  };
}

/** The types `query` asks of: the annotation's, the subject's and a field's key. */
export function askedTypes({ asked, subject, target }: AnnotationQuery): readonly Type[] {
  return [asked, subject, ...(target.kind === 'field' ? [target.key] : [])];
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
  const written = writtenOn(readers, query);
  if (query.read === 'every') {
    // A type converting into several members of a union fits none, so it is left out (§5.5).
    return written
      .filter(({ type }) => readers.checker.fitOf(type, asked) !== undefined)
      .map((each) => readOf(readers, each));
  }
  if (query.target.kind === 'declaration' && isTypeName(readers.checker, asked)) {
    return subject.kind === 'nominal' ? [typeNameOf(asked, subject)] : [];
  }
  const found = written.find(({ type }) => sameNormalForm(type, asked));
  return found === undefined ? [] : [readOf(readers, found)];
}

/** An annotation as written, its type concrete, and what makes the types its form names so. */
interface Written {
  readonly annotation: CheckedAnnotation;
  readonly type: Type;
  readonly substitution: Substitution;
}

/** Every annotation written on what `query` asks of, each with its type made concrete. */
function writtenOn(
  readers: AnswerReaders,
  { subject, target }: AnnotationQuery,
): readonly Written[] {
  if (target.kind === 'field') {
    return typed(readers, onField(readers, subject, target.key), noSubstitution);
  }
  if (subject.kind !== 'nominal') {
    return [];
  }
  // A declaration's annotations name its type parameters, given the subject's arguments.
  const { typeParameters } = subject.entity.declaration;
  const substitution = substitutionFor(typeParameters, subject.arguments);
  return typed(readers, readers.checker.annotations.ofDeclarationOf(subject), substitution);
}

/** The annotations on the field of `struct` that `key`, a literal, names. */
function onField(readers: AnswerReaders, struct: Type, key: Type): readonly CheckedAnnotation[] {
  if (key.kind !== 'literal') {
    return unreachable(`An instantiation makes a field's key a literal, never a ${key.kind}.`);
  }
  const fields = readers.fieldsOf(struct);
  const field =
    typeof key.value === 'string' ? fields && fieldNamedIn(fields, key.value) : undefined;
  return field === undefined ? [] : readers.checker.annotations.ofField(field);
}

function typed(
  readers: AnswerReaders,
  annotations: readonly CheckedAnnotation[],
  substitution: Substitution,
): readonly Written[] {
  return annotations.map((annotation) => ({
    annotation,
    type: readers.concreteIn(substitution, annotation.type),
    substitution,
  }));
}

function readOf(
  readers: AnswerReaders,
  { annotation, type, substitution }: Written,
): AnnotationRead {
  const concrete = (each: Type) => readers.concreteIn(substitution, each);
  return { form: withTypesMapped(annotation.form, concrete), type };
}

/** `subject`'s `TypeName`, the type `asked`: its declaration's own name. */
function typeNameOf(asked: NominalType, subject: NominalType): AnnotationRead {
  const name: ConstantForm = { kind: 'primitive', value: subject.entity.declaration.name.text };
  return { form: { kind: 'struct', type: asked, fields: [name] }, type: asked };
}

function isTypeName(
  checker: AnswerReaders['checker'],
  annotation: Type,
): annotation is NominalType {
  return (
    annotation.kind === 'nominal' &&
    wellKnownArguments(checker, wellKnown.typeName, annotation) !== undefined
  );
}

/**
 * What `call` asks when it calls the prelude's `annotation` or `annotations`, of its type
 * arguments, the type asked for, `S` and `K`; undefined for a call of anything else.
 */
export function annotationQueryOf(
  checker: Pick<Checker, 'languageFunctions'>,
  call: ResolvedCall,
): AnnotationQuery | undefined {
  const read = call.kind === 'function' ? readBy(checker, call.function) : undefined;
  if (call.kind !== 'function' || read === undefined) {
    return undefined;
  }
  const [asked, subject, key] = call.typeArguments;
  return asked === undefined || subject === undefined
    ? unreachable('A call reading annotations resolves with its type arguments.')
    : {
        kind: 'annotation',
        read,
        asked,
        subject,
        target: key === undefined ? { kind: 'declaration' } : { kind: 'field', key },
      };
}

/** Which read of annotations `declaration` is, the prelude's `annotation` or `annotations`. */
export function readBy(
  checker: Pick<Checker, 'languageFunctions'>,
  declaration: FunctionDeclaration,
): AnnotationQuery['read'] | undefined {
  if (isLanguageFunction(checker, wellKnown.annotation, declaration)) {
    return 'one';
  }
  return isLanguageFunction(checker, wellKnown.annotations, declaration) ? 'every' : undefined;
}

/**
 * A call of the prelude's `annotation` or `annotations`, asking of `subject`'s `target`: `one`, the
 * annotation whose type is `asked`; `every` one whose type converts into `asked`.
 */
export interface AnnotationQuery {
  readonly kind: 'annotation';
  readonly read: 'one' | 'every';
  readonly asked: Type;
  readonly subject: Type;
  readonly target: AnnotationTarget;
}

/** What of its struct a read of annotations asks of: the field its key names, or the declaration. */
type AnnotationTarget =
  | { readonly kind: 'field'; readonly key: Type }
  | { readonly kind: 'declaration' };
