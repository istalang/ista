/**
 * The order settling takes a system's variables in (settle.ts `settleAll`): a variable settles
 * after those its bounds mention and those below it with bounds of their own, so a variable bounded
 * only through another settles from what that one settled to; those waiting on each other settle in
 * the order declared. A literal of a collection given to a parameter within a union of literals
 * settles the other way, after it (`givesLiteralsTo`): which literals to keep is the parameter's to
 * say (§8.1 rule 3), so in `pick(row, ["id", "name"])` the items are the `K` they are given to.
 * Settled first, they would agree on `String`, no longer telling which keys were written. A
 * variable given no typed value of its own, only literals written in place and `none`, settles
 * after everything above it alike where a typed value above holds one of its literals
 * (`settlesAsTaken`): whether that literal stays is for what takes it to say (§4.2), so the
 * `"high"` of `if c: "high" else: if d: "low" else: level()`, and the inner `if` of
 * `if c: level() else: if d: "high" else: none`, read what the outer `if` settles to. Settled
 * first, each would hand it a `String`, and the join would be one. What takes it only advises
 * (settle.ts): refused, the variable settles as written. Every other variable keeps its place, and
 * so does one where it or a variable above it joins nothing, so a mistake is reported as it was,
 * by what settled first: `pick(1, pick("a", 1))` reports the inner call alone, and
 * `[1, if c: "a" else: "b"]` a `String` among `Int`s.
 * Rejected: settling them first still, joined as the parameter above joins. What an agreement then
 * widens (`Settling.widenJoin`), and what a declared literal gives a member parameter, would each
 * need to know that parameter too: `[if c: "id" else: "id"]` gives a `String`, and `pair(x, 2)` for
 * an `x: 1` nothing.
 */

import { nodesReachedFrom } from '../../../../../foundation/structures/graphs/reachable.ts';
import { memo } from '../../../../../foundation/structures/memo/index.ts';
import { typeKeys } from '../../identity/type-keys/index.ts';
import type { Substitution } from '../../parts/substitution.ts';
import { openKeysIn } from '../../parts/type-parts.ts';
import type { OpenKey, Type } from '../../type/index.ts';
import {
  freshLiteralsIn,
  hasBounds,
  isOnlyWritten,
  joining,
  type LowerBound,
  mentionedBy,
  type Related,
  relativesOf,
  type VariableBounds,
} from '../variable-bounds.ts';
import type { SettlingView } from './settle.ts';

/** What the order reads of an inference. */
type OrderView = Pick<
  SettlingView,
  'boundsOf' | 'relatedOf' | 'rangesOverLiterals' | 'join' | 'heldBy'
>;

/**
 * Which of `pending` settles next: the first whose bounds mention nothing pending and which either
 * is related to nothing pending or has bounds of its own; else the first whose bounds mention
 * nothing pending; else the first. A variable related to another (`U <: T`) and bounded only
 * through it thus settles after it, so `outer(empty(), 1)` settles `T` by `1` and then `U` by `T`.
 */
export function nextToSettle(
  pending: ReadonlySet<OpenKey>,
  view: SettlingView,
  given: Substitution,
): OpenKey | undefined {
  const isPending = (other: OpenKey, candidate: OpenKey) =>
    other !== candidate && pending.has(other);
  const waitsOn = (candidate: OpenKey) => {
    const taken = given.get(candidate);
    return taken === undefined ? mentionedBy(view.boundsOf(candidate)) : openKeysIn(taken);
  };
  const closed = (candidate: OpenKey) =>
    !waitsOn(candidate).some((other) => isPending(other, candidate));
  // A variable settles after those below it with bounds of their own (`ownBoundedBelow`); one with
  // none settles from what those it is related to settled to.
  const ready = (candidate: OpenKey) =>
    closed(candidate) &&
    !givesLiteralsTo(candidate, view).some((other) => isPending(other, candidate)) &&
    (given.has(candidate) ||
      ((hasOwnBounds(view.boundsOf(candidate)) ||
        !relativesOf(view.relatedOf(candidate)).some((other) => isPending(other, candidate))) &&
        !ownBoundedBelow(candidate, view).some((other) => isPending(other, candidate))));
  return firstOf(pending, ready) ?? firstOf(pending, closed) ?? firstOf(pending, () => true);
}

/** The first of `items`, in order, that `passes`. */
function firstOf<Item>(items: Iterable<Item>, passes: (item: Item) => boolean): Item | undefined {
  for (const item of items) {
    if (passes(item)) {
      return item;
    }
  }
  return undefined;
}

/**
 * Whether `bounds` hold a bound of their variable's own, which a variable above it waits for it to
 * settle by: any but an item apart's (../variable-bounds.ts), which bounds nothing settling reads
 * first, its variable settling from above.
 */
function hasOwnBounds(bounds: VariableBounds): boolean {
  return hasBounds({ ...bounds, lower: joining(bounds.lower) });
}

/**
 * The variables below `parameter` with bounds of their own, which it settles after, as they hand it
 * what they settle to.
 */
function ownBoundedBelow(parameter: OpenKey, view: OrderView): readonly OpenKey[] {
  return [...view.relatedOf(parameter).below.keys()].filter(
    (other) => hasOwnBounds(view.boundsOf(other)) && givesLiteralsTo(other, view).length === 0,
  );
}

/**
 * What `key`, ranging over no literals itself, settles after: every variable above one settling
 * as taken (`settlesAsTaken`); else the variables ranging over some
 * (`SettlingView.rangesOverLiterals`) it is below, and those between, as an array's item is between
 * an `if` in it and the parameter the array is given to, each settling from the one above.
 */
function givesLiteralsTo(key: OpenKey, view: OrderView): readonly OpenKey[] {
  if (view.rangesOverLiterals(key)) {
    return [];
  }
  const above = reachedOver([key], 'above', view);
  if (settlesAsTaken(key, view)) {
    return [...above].filter((each) => each !== key);
  }
  const ranging = [...above].filter(view.rangesOverLiterals);
  const leading = ranging.length === 0 ? ranging : [...reachedOver(ranging, 'below', view)];
  return leading.filter((each) => each !== key && above.has(each));
}

/**
 * Whether `key` settles after all it is given to, which then advise it (the banner): it ranges over
 * no literals, was given no typed value of its own (../variable-bounds.ts `isOnlyWritten`), a
 * typed value above holds one of its literals, and it and every variable above join what they were
 * given. One above that joins nothing reports its mistake reading `key` settled, so `key` keeps
 * its place: `if c: (if d: 1 else: "high") else: level()` reports its inner `if` as ever. The
 * whole condition, for the order and for settling alike.
 */
export function settlesAsTaken(key: OpenKey, view: OrderView): boolean {
  const bounds = view.boundsOf(key);
  if (view.rangesOverLiterals(key) || !isOnlyWritten(bounds)) {
    return false;
  }
  const above = [...reachedOver([key], 'above', view)].filter((each) => each !== key);
  const written = freshLiteralsIn(bounds);
  const holds = (each: OpenKey) => holdsWritten(each, view.boundsOf(each).lower, written, view);
  return above.some(holds) && [key, ...above].every((each) => joins(each, view));
}

/** Whether a typed value among `lower`, bounds of `key`, holds one of the literals `written`. */
export function holdsWritten(
  key: OpenKey,
  lower: readonly LowerBound[],
  written: readonly Type[],
  view: Pick<SettlingView, 'heldBy'>,
): boolean {
  const held = view.heldBy(key, lower);
  return held !== undefined && written.some((literal) => held.has(typeKeys.typeKey(literal)));
}

/**
 * Whether `key`'s lower bounds join under its upper ones, as its bounds stand; they are its own, so
 * they key the answer.
 */
function joins(key: OpenKey, view: OrderView): boolean {
  const bounds = view.boundsOf(key);
  return memo(joined, bounds, () => view.join(key, bounds.lower, bounds.upper) !== undefined);
}

const joined = new WeakMap<VariableBounds, boolean>();

/** `from` and every variable reached from them through their relations on `side`. */
function reachedOver(
  from: readonly OpenKey[],
  side: keyof Related,
  view: OrderView,
): ReadonlySet<OpenKey> {
  return nodesReachedFrom(from, (each) => [...view.relatedOf(each)[side].keys()]);
}

/**
 * What settling `parameter` waits on (`settleAll`): the variables its bounds mention, those below
 * it with bounds of their own (`ownBoundedBelow`), and those it gives literals to.
 */
export function waitedOn(parameter: OpenKey, view: OrderView): readonly OpenKey[] {
  return [
    ...mentionedBy(view.boundsOf(parameter)),
    ...ownBoundedBelow(parameter, view),
    ...givesLiteralsTo(parameter, view),
  ];
}
