/**
 * The one join (proposal 21, Rule 5; §4.2): the type several values agree on where none is
 * expected, what an `if`'s or a `match`'s branches, a collection's items, `??`'s two sides, a
 * body's tail and its `return`s, and a type parameter's lower bounds settle on.
 *
 * It is taken over all the types at once, so their order never matters (B125): the type every other
 * one is below or converts into (fit/index.ts), from the given types, else from their widenings
 * (../parts/widening.ts, as values converted into the join). A given type is kept as it is spelled:
 * `Status` for a `Status` and a `"draft"`, `MaybeInt` for a `MaybeInt` and an `Int`. Of types
 * converting into each other the least wrapped in one-element tuples wins, since a conversion applies
 * once: `Int` and `(Int,)` join to `Int`, and `Int`, `(Int,)` and `((Int,),)` to `(Int,)`. A
 * function's mark and sendability join as any covariant type.
 *
 * A join builds no new union but §4.2's `None`: values that may be `none` join to the optional of
 * what they hold beside it, so `1` and `none` join to `Int?`, while `1` and `"a"` have no join.
 * `Never`, the type of a producer that leaves, joins anything.
 *
 * Where no given type or widening holds the others, types of one head join part by part, in this
 * one place (`partwiseJoin`): each covariant part to its parts' join, every other part only where
 * all are the same. So `(1, 20)` and `(none, none)` join to `(Int?, Int?)`, and the closed
 * `Result<Int, Never>` and `Result<Never, String>` to `Result<Int, String>` (Kotlin's and Scala's
 * pointwise lub), a nominal type's argument stopping at its parameter's bound as widening does
 * (`Box<"draft">` and `Box<"done">` for `struct Box<T: Status>` join to `Box<Status>`). Function
 * types join only whole: their parameters are no covariant part.
 */

import { distinctItems } from '../../../../foundation/structures/equality.ts';
import { optionalOf } from '../algebra/index.ts';
import { isBelow } from '../algebra/questions.ts';
import { sameNormalForm } from '../identity/identity.ts';
import { typeKeys } from '../identity/type-keys/index.ts';
import { argumentBoundOf, widened } from '../parts/widening.ts';
import type { Type } from '../type/index.ts';
import { isPrimitive } from '../type/primitives.ts';
import { singleElement } from '../type/tuples.ts';
import { typeChildren, withTypeChildren } from '../type/type-children.ts';
import type { TypeRules } from '../type/type-rules.ts';
import { type Fitting, matchConversion } from './fit/index.ts';
import { pairedFitParts, type TypePair } from './fit/paired-parts.ts';
import type { TypedProducer } from './producer.ts';
import { heldBesideNone } from './unwrapped.ts';

/** The type all inputs join to, retaining their numeric evidence until a destination is chosen. */
export function joinOf(inputs: readonly TypedProducer[], fitting: Fitting): Type | undefined {
  const valued = inputs.filter(({ type }) => !isPrimitive(type, 'Never'));
  return presentJoin(valued, fitting) ?? optionalJoin(valued, fitting);
}

/** Whether every producer can supply a value of `holder`. */
export function holdsEach(
  holder: Type,
  inputs: readonly TypedProducer[],
  fitting: Fitting,
): boolean {
  return inputs.every(
    ({ type, numeric }) => matchConversion({ type, numeric }, holder, fitting) !== undefined,
  );
}

function presentJoin(inputs: readonly TypedProducer[], fitting: Fitting): Type | undefined {
  return (
    leastWrappedHolder(inputs, fitting) ??
    leastWrappedHolder(
      inputs.map((input) => ({ ...input, type: widened(input.type, 'joined', fitting) })),
      fitting,
    ) ??
    partwiseJoin(inputs, fitting)
  );
}

/**
 * The type of `inputs`' one head whose every part is what their parts there join to, when it holds
 * them all (the banner); undefined where their heads differ or a part has no join.
 */
function partwiseJoin(inputs: readonly TypedProducer[], fitting: Fitting): Type | undefined {
  const [head, ...others] = inputs.map(({ type }) => type);
  if (head === undefined || others.length === 0 || head.kind === 'function') {
    return undefined;
  }
  const paired = others.map((other) => pairedFitParts(head, other, fitting));
  if (!paired.every((pairs) => pairs !== undefined)) {
    return undefined;
  }
  const parts: Type[] = [];
  for (const [index, child] of typeChildren(head).entries()) {
    const variance = paired[0]?.[index]?.variance;
    const at = [child, ...paired.map((pairs) => (pairs[index] as TypePair).second)];
    const part = partJoin(at, variance?.kind === 'covariant', fitting);
    if (part === undefined) {
      return undefined;
    }
    parts.push(withinArgumentBound(head, index, { part, at }, fitting));
  }
  const joined = withTypeChildren(head, parts);
  return holdsEach(joined, inputs, fitting) ? joined : undefined;
}

/**
 * `part`, what a nominal head's `index`th arguments, `at`, join to, stopped at its parameter's
 * bound as widening stops (../parts/widening.ts): where the join leaves the bound and every argument
 * lies within it, the bound, so `Box<"draft">` and `Box<"done">` for `struct Box<T: Status>` join
 * to `Box<Status>`, never a `Box<String>` no bound allows.
 */
function withinArgumentBound(
  head: Type,
  index: number,
  { part, at }: { readonly part: Type; readonly at: readonly Type[] },
  rules: TypeRules,
): Type {
  const bound = head.kind === 'nominal' ? argumentBoundOf(head, index, rules) : undefined;
  const below = (type: Type) => bound !== undefined && isBelow(type, bound, rules).kind === 'yes';
  return bound !== undefined && !below(part) && at.every(below) ? bound : part;
}

/** What `parts` at one position join to: their join where it is covariant, else the one they all are. */
function partJoin(parts: readonly Type[], covariant: boolean, fitting: Fitting): Type | undefined {
  const [first] = parts;
  if (first !== undefined && parts.every((part) => sameNormalForm(part, first))) {
    return first;
  }
  return covariant
    ? joinOf(
        parts.map((type) => ({ type })),
        fitting,
      )
    : undefined;
}

/** Candidate types may coincide while their producers differ in whether or how they convert. */
function leastWrappedHolder(inputs: readonly TypedProducer[], fitting: Fitting): Type | undefined {
  const candidates = distinctItems(
    inputs.map(({ type }) => type),
    sameNormalForm,
    typeKeys.typeKey,
  );
  const holders = candidates.filter((candidate) => holdsEach(candidate, inputs, fitting));
  const least = Math.min(...holders.map(wrapping));
  return holders.find((holder) => wrapping(holder) === least);
}

/** How many one-element tuples `type` is wrapped in. */
function wrapping(type: Type): number {
  const element = singleElement(type);
  return element === undefined ? 0 : 1 + wrapping(element);
}

/**
 * The optional of what `types` hold beside `none` join to, when some of them may be `none`;
 * undefined when none may be, or what they hold has no join.
 */
function optionalJoin(inputs: readonly TypedProducer[], fitting: Fitting): Type | undefined {
  const { present, withNone } = besideNone(inputs, fitting);
  const base = withNone ? presentJoin(present, fitting) : undefined;
  return base === undefined ? undefined : optionalOf(base, fitting);
}

/** Each producer's non-None part, and whether any producer may be None. */
export function besideNone(inputs: readonly TypedProducer[], rules: TypeRules) {
  const present: TypedProducer[] = [];
  let withNone = false;
  for (const input of inputs) {
    const part = heldBesideNone(input.type, rules);
    withNone ||= part !== input.type;
    if (part !== undefined) {
      present.push(part === input.type ? input : { type: part });
    }
  }
  return { present, withNone };
}
