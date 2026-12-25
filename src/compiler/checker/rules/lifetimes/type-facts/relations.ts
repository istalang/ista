/**
 * The relations between types that lifetimes and copies are stated over (proposal 25B, rule 5),
 * each named once: whether a value may hold an unbounded node by value (`holdsUnbounded`), whether
 * two values may share a node (`mayShare`), and whether two handles may be one (`mayAlias`). A type
 * parameter or an `any`, at any depth, holds and may share with everything.
 *
 * - **Holding is by value:** through fields, elements and variants, never behind a handle.
 * - **Sharing is through an unbounded node** both hold (`@UnboundedSize`): a wrapper shares with
 *   what it wraps, and two siblings with each other.
 * - **Types are compared as values convert,** not by spelling: a conversion that doesn't rebuild a
 *   value (a literal to its base, a function's sendability erased, a value into a wider union)
 *   leaves one node under both types. Two types may be one (`mayBeOne`) unless their shapes tell them
 *   apart: another primitive, another declaration, or type arguments told apart alike; a type
 *   parameter is a wildcard, and a function, a union or a structural type matches anything.
 */

import { memo } from '../../../../../foundation/structures/memo/index.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { isHandleType } from '../../../types/properties/handles.ts';
import { foldValue, heldView } from '../../../types/properties/value-walk.ts';
import type { NominalType, Type } from '../../../types/type/index.ts';
import { baseOf } from '../../../types/type/literals.ts';
import { isUnboundedSize } from './externs.ts';
import { isUnknown } from './reach.ts';

/** The relations asking what a value holds (the banner), over one checker's types. */
export interface TypeRelations {
  /**
   * Whether a value of `type` may hold an unbounded node by value, a type parameter's or an `any`'s
   * included: the values whose second holder a write can copy unboundedly (rule 1).
   */
  readonly holdsUnbounded: (type: Type) => boolean;
  /** Whether values of `first` and `second` may share a node. */
  readonly mayShare: (first: Type, second: Type) => boolean;
}

/** The relations over `checker`'s types (the banner), what each type holds found once. */
export function typeRelations(checker: CheckerContext): TypeRelations {
  const contained = new Map<string, Contained>();
  const containedIn = (type: Type) =>
    memo(contained, checker.typeKeys.typeKey(type), () => containedOf(checker, type));
  const unbounded = (type: Type) =>
    [...containedIn(type).types].filter(
      (each): each is NominalType => each.kind === 'nominal' && isUnboundedSize(checker, each),
    );
  return {
    holdsUnbounded: (type) => containedIn(type).anything || unbounded(type).length > 0,
    mayShare: (first, second) =>
      containedIn(first).anything ||
      containedIn(second).anything ||
      unbounded(first).some((each) => unbounded(second).some((other) => mayBeOne(each, other))),
  };
}

/** Whether a handle of `first` and one of `second` may be one handle (the banner). */
export function mayAlias(first: NominalType, second: NominalType): boolean {
  return mayBeOne(first, second);
}

/** What a value of a type holds by value: any value at all, or values of `types`. */
interface Contained {
  readonly anything: boolean;
  readonly types: ReadonlySet<Type>;
}

/** What a value of `type` holds by value, itself included (`Contained`). */
function containedOf(checker: CheckerContext, type: Type): Contained {
  const nothing: Contained = { anything: false, types: new Set() };
  return foldValue<Contained>(heldView(checker), type, {
    again: () => nothing,
    own: (part) =>
      isUnknown(part)
        ? { anything: true, types: new Set() }
        : { ...nothing, types: new Set([part]) },
    join: (first, second) => ({
      anything: first.anything || second.anything,
      types: new Set([...first.types, ...second.types]),
    }),
    enters: (part) => !isHandleType(part),
    settled: ({ anything }) => anything,
  });
}

/** Whether a value of `first` may be one of `second` once converted (the banner). */
function mayBeOne(first: Type, second: Type): boolean {
  const one = baseOf(first);
  const other = baseOf(second);
  if (isUnknown(one) || isUnknown(other) || isWide(one) || isWide(other)) {
    return true;
  }
  if (one.kind === 'nominal' && other.kind === 'nominal') {
    return one.entity === other.entity && pairwise(one.arguments, other.arguments);
  }
  if (one.kind === 'tuple' && other.kind === 'tuple') {
    return pairwise(one.elements, other.elements);
  }
  if (one.kind === 'primitive' && other.kind === 'primitive') {
    return one.name === other.name;
  }
  return false;
}

/** Whether a type matches others of other shapes (the banner). */
function isWide(type: Type): boolean {
  switch (type.kind) {
    case 'function':
    case 'union':
    case 'meet':
    case 'difference':
    case 'anonymous':
    case 'mapped':
    case 'recursive':
      return true;
    default:
      return false;
  }
}

/** Whether two lists of types are as long, and each pair may be one. */
function pairwise(first: readonly Type[], second: readonly Type[]): boolean {
  return (
    first.length === second.length &&
    first.every((each, index) => mayBeOne(each, second[index] as Type))
  );
}
