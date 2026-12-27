/**
 * A value's data kind (proposal 8, Rule 2), in one home: the kinds the parts a value holds are of,
 * read on the walk over what a value holds (value-walk.ts), as whether it may leave its instance is
 * (traits/derived/sendability.ts). The data rule (rules/kinds/data-kinds.ts) holds every value code
 * handles to its code's mark.
 *
 * - A handle that stays in its process (`extern live struct`) is `live`; a value a `dispose` of a
 *   kind may take is of it, since releasing it calls that code (Rule 2's implicit calls), whatever
 *   that dispose's constraints: meeting a trait asks a type's kinds (Rule 4), so they never ask it.
 *   So a slot, whose runtime `dispose` is `ista`, is ista, and a future and a resolver are of their
 *   kind, `live`, `ista` or a variable, as their `K fn dispose` is, and a `Deferred<M>` of its mark
 *   variable, which `M fn dispose` makes a kind once given. Anything holding one at any depth is
 *   of its kind, whatever else it holds, a future's value among it, so one type may hold both
 *   kinds, which no code may handle.
 * - A function is simple data, whatever its mark: holding one isn't calling it (Rule 2).
 * - A type parameter's values are simple where they are handled: generic code passes them through,
 *   and the code that names their type handles them (Rule 3). An associated type of one, or an
 *   entry of one (`S[K]`), is named by no caller, so its kinds are those its bounds allow (§9.2,
 *   traits/derived/data-kind.ts).
 * - An unreduced type `match` may be any of its cases' types, as its arguments instantiate them
 *   (§4.6), what a case takes from a type not known yet passing through as a parameter does.
 * - A type holds what its written types do (value-walk.ts `handledView`): a struct's fields', an
 *   enum's variants', an extern type's arguments, every one whatever its `@Holds` says (§5.5),
 *   since a native may give back a value of an argument the handle only watches, as `deref` does,
 *   which code then handles. A field whose type its default gives adds no kind (§9.1: its default
 *   is judged as code of the kind its written fields give, and one holding a part whose kind the
 *   type arguments decide, `partsDecidedBy`, is refused, rules/kinds/data-kinds.ts), so no default
 *   is checked to find a kind, which a body still being checked may ask (a lambda inferring its
 *   mark).
 */

import { distinctItems } from '../../../../foundation/structures/equality.ts';
import type { TypeBinder } from '../../../syntax/declarations/binders.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { unionOf } from '../algebra/index.ts';
import { sameNormalForm } from '../identity/identity.ts';
import { mentionsAnyOf } from '../parts/type-parts.ts';
import { isComputedAlias } from '../type/computed/computed-aliases.ts';
import { isComputed } from '../type/computed/computed-types.ts';
import { kindType, simpleMark } from '../type/functions/code-marks.ts';
import type { NominalType, OpenKey, Type } from '../type/index.ts';
import { isTethered, staysInProcess } from './handles.ts';
import { handledView, typesHeld } from './value-walk.ts';

/**
 * The parts a value of `type` holds that `parameters` decide and that may add a kind once they
 * are instantiated.
 */
export function partsDecidedBy(
  checker: CheckerContext,
  type: Type,
  parameters: readonly TypeBinder[],
): readonly Type[] {
  return dependentAmong(typesHeld(handledView(checker), type), decidedBy(parameters));
}

/** Whether a type names one of `parameters`, so their arguments decide it. */
function decidedBy(parameters: readonly TypeBinder[]): (part: Type) => boolean {
  const keys = new Set<OpenKey>(parameters);
  return (part) => mentionsAnyOf(part, keys);
}

/**
 * The parts of `parts`, a walk's, that `decided` picks and that may add a kind: a parameter, a type
 * its arguments compute, or one of a kind of its own. The walk lists every part at any depth, so
 * a part holding others, `List<T>`, adds only its own kind, and the parts it holds, `T`, are
 * read again themselves.
 */
function dependentAmong(parts: readonly Type[], decided: (part: Type) => boolean): readonly Type[] {
  const adds = (part: Type) => part.kind === 'parameter' || isComputed(part) || mayOwnKind(part);
  return distinctItems(
    parts.filter((part) => decided(part) && adds(part)),
    sameNormalForm,
  );
}

/**
 * The kinds the parts a value of `type` holds are of, a type within `Persistence`, `Never` where no
 * part has one: found by one walk over what it holds (`walkedKindsOf`), which `walkedOf` keeps
 * under the type's key.
 */
export function heldKindsOf(type: Type, walkedOf: (type: Type) => Type): Type {
  return holdsNoKind(type) ? simpleMark : walkedOf(type);
}

/**
 * The kinds of `type` found by walking what it holds whole, as whether it may leave its instance is
 * (traits/derived/sendability.ts): it asks no kinds of the checker's entries, so none is asked
 * again while it computes. Where a type recurs it holds nothing more (value-walk.ts).
 */
export function walkedKindsOf(checker: CheckerContext, type: Type): Type {
  return kindsUnion(
    checker,
    typesHeld(handledView(checker), type).map((part) => ownValueKindsOf(checker, part)),
  );
}

/** The kinds `kinds` hold together, their union. */
function kindsUnion(checker: CheckerContext, kinds: readonly Type[]): Type {
  return unionOf(kinds, checker.typeRules);
}

/**
 * Whether a value of `part` may be of a kind by what it is, whatever its arguments: a tethered
 * handle, `live` when it stays in its process, else only if disposable, a future and a resolver
 * among them.
 */
function mayOwnKind(part: Type): part is NominalType {
  return part.kind === 'nominal' && isTethered(part.entity.declaration);
}

/**
 * The kinds a value of `part` is of itself, by what it is, not what it holds: an associated type,
 * an entry of a type not known yet or a use of an alias computed by a call (§4.6) those its bounds
 * allow. A type `match` use has none of its own: the walk reads its cases' types
 * (value-walk.ts `handledView`), which a computed use has none of.
 */
function ownValueKindsOf(checker: CheckerContext, part: Type): Type {
  const bounded = part.kind === 'reducible' && isComputedAlias(part.declaration);
  if (part.kind === 'associated' || part.kind === 'field' || bounded) {
    return checker.boundKindsOf(part);
  }
  if (!mayOwnKind(part)) {
    return simpleMark;
  }
  if (staysInProcess(part.entity.declaration)) {
    return kindType(checker.typeRules, 'live');
  }
  // Only a value with an identity of its own is disposable (rules/disposal/disposal.ts).
  return checker.disposeKindsOf(part);
}

/**
 * Whether no value of `type` holds anything of a kind, by its form alone: a primitive, a literal, a
 * function (simple data, proposal 8, Rule 2) or a type parameter's value (passed through, Rule 3).
 * Most values a body computes are, so their kinds need no key. Any other type, a meet or a
 * difference among them, may hold one, so its kinds are computed.
 */
function holdsNoKind(type: Type): boolean {
  switch (type.kind) {
    case 'primitive':
    case 'literal':
    case 'function':
    case 'parameter':
    case 'variable':
    case 'error':
      return true;
    default:
      return false;
  }
}
