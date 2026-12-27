/**
 * The values a generic function's code puts into an `any` that only an instantiation decides
 * (§8.3), kept as every such question is: closed over the calls it makes (closed-over-calls.ts).
 *
 * - **A value written into an `any`** whose type, or the `any` type, names the function's own type
 *   parameters: only an instantiation says which type is put in, and so which types an `any`
 *   holds (../expansion/held-members.ts).
 * - **A read of only some of what a value holds**, a type test's or a pattern's (§11.3), one of
 *   whose types isn't known yet: only an instantiation says whether it reads an `any` out, or
 *   takes a value of a type known into the `any` it was tested as. The second no code writes, so
 *   the witnesses it carries are instantiated where the instantiation is (`DecidedConversion.by`).
 *
 * What an instantiation decides keeps its types as the function writes them (`Written`): whether a
 * chain of instantiations ends is read off them (chains/instance-chains.ts).
 */

import { typeParametersOf } from '../../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { codeBodiesOf } from '../../../rules/flow/function-code.ts';
import type { HeldRead } from '../../../surface/body/checked-body.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import {
  type Conversion,
  conversionsPutBy,
  type HeldPair,
  heldConversions,
  heldPairs,
  witnessesPutIn,
} from '../../../types/fitting/any-conversions.ts';
import { sameNormalForm } from '../../../types/identity/identity.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { mentionsAnyOf } from '../../../types/parts/type-parts.ts';
import { membersOf, type OpenKey, type Type } from '../../../types/type/index.ts';
import { laidOutThrough, unfolded } from '../../../types/type/recursive-types.ts';
import { closedOverCalls, typeMappingOf } from './closed-over-calls.ts';

/** A function at its type arguments, as a call instantiating it gives them. */
export type Instance = Pick<FunctionCall, 'function' | 'typeArguments'>;

/**
 * A conversion's types as the code an instantiation decided it in writes them: the type asked
 * for, the type put in, and the type parameters either may name.
 */
export interface Written {
  readonly asked: Type;
  readonly member: Type;
  readonly names: ReadonlySet<OpenKey>;
}

/** A value an instantiation puts into an `any`, with its types as written. */
export interface DecidedConversion {
  readonly conversion: Conversion;
  readonly written: Written;
  /**
   * What puts the value in: code writing it there; a read, of a value of a type known as the
   * `any` type it was tested as; or a read by trait, of an annotation it takes. Only code names
   * the witnesses carried: those of the other two are instantiated with the instantiation
   * deciding the value, and judged there.
   */
  readonly by: 'code' | 'read' | 'annotation';
}

/**
 * Whether only an instantiation says what the read of `member` out of a value of `from` puts into
 * an `any`, so the calls instantiating the function are left it: a member read isn't known yet,
 * and may be made an `any` type, and `from` doesn't hold it as it is, which it then would whatever
 * it is made (`T` out of a `T?`). What is left of a type `from` holds (`T - None`, proposal 21) is
 * some of what it holds, whatever it is made: no type it didn't hold.
 */
export function awaitsReading({ from, member }: Pick<HeldRead, 'from' | 'member'>): boolean {
  const holding = [from, ...membersOf(unfolded(from))];
  return membersOf(unfolded(member)).some((read) => {
    const { laidOut } = laidOutThrough(read);
    return !(isKnown(read) || holding.some((holder) => sameNormalForm(holder, laidOut)));
  });
}

/** What a function leaves the calls instantiating it (the banner). */
type Left = ({ readonly kind: 'put' } & Conversion) | ({ readonly kind: 'read' } & HeldPair);

export class LeftConversions {
  readonly #checker: CheckerContext;
  readonly #left: (declaration: FunctionDeclaration) => readonly Left[];

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.#left = closedOverCalls<Left>(checker, {
      name: 'conversions left',
      own: (declaration, own) => ownLeft(checker, declaration, own),
      typesOf,
      mapped: (left, mapping) =>
        left.kind === 'put'
          ? { kind: 'put', to: mapping.any(left.to), member: mapping.type(left.member) }
          : {
              ...left,
              from: mapping.type(left.from),
              holder: mapping.type(left.holder),
              to: mapping.type(left.to),
            },
      keyedBy: typesOf,
    });
  }

  /** What `call`'s function left, as its type arguments decide it. */
  decidedBy(call: Instance): readonly DecidedConversion[] {
    const checker = this.#checker;
    const names = new Set<OpenKey>(typeParametersOf(call.function.typeParameters));
    const mapping = typeMappingOf(checker, call);
    return this.#left(call.function).flatMap((left): readonly DecidedConversion[] => {
      if (left.kind === 'put') {
        const { to, member } = left;
        return [
          {
            conversion: { to: mapping.any(to), member: mapping.type(member) },
            written: { asked: to, member, names },
            by: 'code',
          },
        ];
      }
      const decided = {
        ...left,
        from: mapping.type(left.from),
        holder: mapping.type(left.holder),
        to: mapping.type(left.to),
      };
      return heldConversions(checker, decided).map((conversion) => ({
        conversion,
        written: { asked: left.to, member: left.holder, names },
        by: conversion.member.kind === 'any' ? 'code' : 'read',
      }));
    });
  }
}

/** What `declaration`'s own code leaves, `own` its type parameters (the banner). */
function ownLeft(
  checker: CheckerContext,
  declaration: FunctionDeclaration,
  own: ReadonlySet<OpenKey>,
): readonly Left[] {
  const bodies = codeBodiesOf(checker, declaration);
  return [
    ...bodies
      .flatMap((body) => conversionsPutBy(checker, body))
      .map(({ conversion }) => conversion)
      .filter(
        (conversion) =>
          witnessesPutIn(checker, conversion) === undefined ||
          mentionsAnyOf(conversion.to, own) ||
          mentionsAnyOf(conversion.member, own),
      )
      .map((conversion): Left => ({ kind: 'put', ...conversion })),
    ...bodies
      .flatMap((body) => body.heldReads())
      .filter(awaitsReading)
      .flatMap(heldPairs)
      .filter(({ holder, to }) => mentionsAnyOf(holder, own) || mentionsAnyOf(to, own))
      .map((pair): Left => ({ kind: 'read', ...pair })),
  ];
}

/** The types what is left is kept by, and told apart by. */
function typesOf(left: Left): readonly Type[] {
  // A read's holder first, a put's `any` last: the two of one pair of types are told apart.
  if (left.kind === 'put') {
    return [left.member, left.to];
  }
  // A type tested as twice: it and the same type read are two pairs.
  return [left.from, left.holder, left.to, ...(left.isTested ? [left.to] : [])];
}
