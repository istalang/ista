/**
 * What a type given a type parameter bounds it by (§8.1): a pack takes only a tuple, `Unit` or a
 * pack; a member parameter (`T in U`) only a type of one member of `U`, a literal of a member's
 * base as that base, a value of several members being for the caller to narrow. And what its lower
 * bounds give it to join (../../fitting/join.ts): a fresh literal its base. A placeholder, a
 * value's own type, keeps it where an upper bound holds a literal of that base (§4.3), so a
 * difference tests the literal; a type argument takes the base, an upper bound refusing it chosen
 * instead (settle.ts rule 4), so no literal reaches an invariant position or a result (§8.1).
 * Either keeps a literal a typed bound beside it already holds (`heldLiterals`), the join being
 * that bound: the one place the rule lives (§4.2), since a branch's value, a collection's items and
 * a type argument are each a variable joined here, and a part of a value written in place is
 * joined with its siblings' parts by the same reading (aggregate-agreement.ts). For a member parameter, the one member they all
 * are; a variable bounded by members alone fills it as it stands, its being one member judged once
 * it settles.
 */

import { distinctItems } from '../../../../../foundation/structures/equality.ts';
import { openTypeBoundOf } from '../../conditions/reading/open-bounds.ts';
import type { Fitting } from '../../fitting/fit/index.ts';
import { isOneMember } from '../../fitting/member-arguments.ts';
import type { TypedProducer } from '../../fitting/producer.ts';
import { numericEvidence } from '../../fitting/producer.ts';
import { sameNormalForm } from '../../identity/identity.ts';
import { typeKeys } from '../../identity/type-keys/index.ts';
import { literalOrBase } from '../../parts/literal-types.ts';
import { type Substitution, substitute } from '../../parts/substitution.ts';
import { mentionsAnyOf } from '../../parts/type-parts.ts';
import { widened } from '../../parts/widening.ts';
import { fillsPack, isPack } from '../../type/functions/function-types.ts';
import type { OpenKey, Type } from '../../type/index.ts';
import { membersOf, openKeyType, standingParameter } from '../../type/index.ts';
import { baseOf } from '../../type/literals.ts';
import { isPrimitive } from '../../type/primitives.ts';
import type { TypeRules } from '../../type/type-rules.ts';
import type { Bound, LowerBound, VariableBounds } from '../variable-bounds.ts';
import type { Guides } from './aggregate-agreement.ts';

/** What `given` fills a parameter with: a type, nothing, or nothing for holding several members. */
export type Filling =
  | { readonly kind: 'fills'; readonly type: Type }
  | { readonly kind: 'none' }
  | { readonly kind: 'severalMembers' };

const fillsNothing: Filling = { kind: 'none' };

/**
 * What `given` fills `parameter` with: itself, unless `parameter` is a pack or a member
 * parameter, `union` being what its own union is so far (types/fitting/member-arguments.ts
 * `isOneMember`).
 */
export function fillingOf(
  parameter: OpenKey,
  given: Type,
  union: Type | undefined,
  fitting: Fitting,
): Filling {
  if (isPack(openKeyType(parameter)) && !fillsPack(given)) {
    return fillsNothing;
  }
  if (
    union === undefined ||
    given.kind === 'error' ||
    isPrimitive(given, 'Never') ||
    boundWithinMembers(union, given, fitting)
  ) {
    return { kind: 'fills', type: given };
  }
  const memberOf = (type: Type) =>
    [type, baseOf(type)].find((each) => isOneMember(union, each, fitting));
  const members = membersOf(given).map(memberOf);
  const [only] = members;
  if (members.length === 1 || only === undefined) {
    return only === undefined ? fillsNothing : { kind: 'fills', type: only };
  }
  return members.every((member) => member !== undefined)
    ? { kind: 'severalMembers' }
    : fillsNothing;
}

/**
 * Whether `given` is a variable bounded by members of `union` alone, so it fills a member
 * parameter as it stands and being one member is judged on what it settles to. A variable that
 * may settle outside the union is refused, or an overload's clash would hang on declaration order.
 */
function boundWithinMembers(union: Type, given: Type, fitting: Fitting): boolean {
  const bound = given.kind === 'variable' ? openTypeBoundOf(given, fitting) : undefined;
  return (
    bound !== undefined && membersOf(bound).every((member) => isOneMember(union, member, fitting))
  );
}

/**
 * What a type parameter ranges over (§8.1), which decides what its lower bounds keep and how they
 * join: one member of a union (`S in U`), some literals of one (`K: keyof(S)`, `T: Status`), the
 * literals given kept and joined into their union, or any type.
 */
export type Ranging = 'oneMember' | 'someLiterals' | 'anyType';

/**
 * The types `lower` bounds give `variable`, as the banner says: a literal held beside it as it is;
 * else a type argument a fresh one widened, but for one ranging over some literals, any other as
 * it is `joined`; a placeholder a fresh literal as its base unless an upper bound holds a literal
 * of that base, each read on its own, so `Int - 0` beside `Int` keeps `1` though their union is
 * `Int`. Bounds giving alike
 * (`givesAlike`) give once: a join asks nothing of a type twice, so a literal's many items of one
 * type cost it one.
 */
export function loweredTypes(
  variable: OpenKey,
  { lower, upper }: { readonly lower: readonly LowerBound[]; readonly upper: readonly Bound[] },
  fitting: Fitting,
  ranging: Ranging,
): readonly TypedProducer[] {
  const isParameter = standingParameter(variable) !== undefined;
  const distinct = distinctItems(lower, givesAlike, ({ type }) => typeKeys.typeKey(type));
  const held = heldLiterals(distinct, fitting, ranging);
  return distinct.map(({ type, fresh, joined, numeric }) => {
    const given = numericEvidence({ type, numeric }, fitting);
    if (type.kind === 'literal' && held?.has(typeKeys.typeKey(type)) === true) {
      return { type, numeric: given };
    }
    if (isParameter) {
      return { type: argumentGiven({ type, fresh, joined }, ranging, fitting), numeric: given };
    }
    const kept =
      !fresh ||
      type.kind !== 'literal' ||
      upper.some((bound) => literalOrBase(type.value, bound.type, fitting).kind === 'literal');
    return { type: kept ? type : baseOf(type), numeric: given };
  });
}

/**
 * Whether two lower bounds give a variable the same (`loweredTypes`): one type, as fresh, joined
 * alike, with the very digits written, all it reads of a bound.
 */
function givesAlike(first: LowerBound, second: LowerBound): boolean {
  const sameJoined =
    first.joined === second.joined ||
    (first.joined !== undefined &&
      second.joined !== undefined &&
      sameNormalForm(first.joined, second.joined));
  return (
    first.fresh === second.fresh &&
    first.numeric === second.numeric &&
    sameJoined &&
    sameNormalForm(first.type, second.type)
  );
}

/**
 * The literals `bounds` of a type of their own hold already, each a member of what its bound
 * gives, by type key: one of them given beside stays, so the join is that bound's and no value
 * beside it converts (§4.2): `pick(level(), "high")` and `if c: level() else: "high"` are a
 * `"low" | "high"`. Read once for all the bounds, each asked nothing twice; undefined where no
 * literal is given to ask it, or the variable ranges over literals, keeping them all.
 */
export function heldLiterals(
  bounds: readonly LowerBound[],
  fitting: Fitting,
  ranging: Ranging,
): ReadonlySet<string> | undefined {
  if (ranging !== 'anyType' || !bounds.some(({ type }) => type.kind === 'literal')) {
    return undefined;
  }
  const typed = bounds.filter(({ fresh }) => !fresh);
  const members = typed.flatMap((bound) => membersOf(argumentGiven(bound, 'anyType', fitting)));
  return new Set(members.filter(({ kind }) => kind === 'literal').map(typeKeys.typeKey));
}

/** What a lower bound gives a type argument (`loweredTypes`): as `joined`, else widened unless kept. */
function argumentGiven(
  { type, fresh, joined }: Pick<LowerBound, 'type' | 'fresh' | 'joined'>,
  ranging: Ranging,
  fitting: Fitting,
): Type {
  const widens = ranging === 'anyType' || (fresh && ranging === 'oneMember');
  if (joined !== undefined || !widens) {
    return joined ?? type;
  }
  return widened(type, fresh ? 'joined' : 'inferred', fitting);
}

/** Whether `type`, what a part settled to or tells so far, is the `guide` its siblings agree on. */
function isGuidedTo(guide: Type | undefined, type: Type): boolean {
  return guide !== undefined && sameNormalForm(guide, type);
}

/** The type argument made by a composite holding written literals, where it holds any.
 * Only those open positions widen in a fresh composite (`(1, k)` keeps a declared `k`), and none
 * that settled on what its siblings agree on (`guides`), which a typed value among them gave. */
export function writtenJoinOf(
  settled: Substitution,
  { boundsOf, guides }: { boundsOf: (key: OpenKey) => VariableBounds; guides: Guides | undefined },
  rules: TypeRules,
): ((type: Type) => Type | undefined) | undefined {
  const written = new Map<OpenKey, Type>();
  for (const [key, type] of settled) {
    if (
      standingParameter(key) === undefined &&
      !isGuidedTo(guides?.get(key), type) &&
      boundsOf(key).lower.some((bound) => bound.fresh || bound.numeric !== undefined)
    ) {
      written.set(key, widened(type, 'joined', rules));
    }
  }
  if (written.size === 0) {
    return undefined;
  }
  const asGiven = new Map([...settled, ...written]);
  return (type) => (mentionsAnyOf(type, written) ? substitute(type, asGiven, rules) : undefined);
}
