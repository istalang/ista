/**
 * What a call of the prelude's `annotation` or `annotations` asks (§5.5): which of the two reads
 * it is, the type asked for, the subject and, for a field's, its key, all types, so a generic
 * body's query is made concrete as any type it names is, by each reader its own way
 * (`concreteQuery`). What a query reads is annotation-answers.ts.
 */

import { wellKnown } from '../../../../../foundation/language/well-known/index.ts';
import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { Checker } from '../../../check.ts';
import type { Type } from '../../../types/type/index.ts';
import type { ResolvedCall } from '../../calls/resolved-call.ts';
import { isLanguageFunction } from '../language-functions.ts';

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
  return annotationQuery(read, call.typeArguments);
}

/** The query a read of annotations given `typeArguments` asks: the type asked for, `S` and `K`. */
export function annotationQuery(
  read: AnnotationQuery['read'],
  [asked, subject, key]: readonly Type[],
): AnnotationQuery {
  return asked === undefined || subject === undefined
    ? unreachable('A read of annotations has its type arguments.')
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
