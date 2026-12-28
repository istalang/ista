/**
 * A parameter's bounds as settling reads them (settle.ts): with what the parameters they mention
 * settled to substituted, a type argument's lower bounds joined with the literals written open in
 * them as their bases (fillings.ts); and with what the parameters related to it settled to.
 */

import { noSubstitution, type Substitution, substitute } from '../../parts/substitution.ts';
import { type OpenKey, standingParameter } from '../../type/index.ts';
import type { TypeRules } from '../../type/type-rules.ts';
import {
  asLower,
  type Bound,
  type BoundSource,
  handedAcross,
  type Related,
  type VariableBounds,
} from '../variable-bounds.ts';
import type { CallVariables } from '../variables.ts';
import type { Guides } from './aggregate-agreement.ts';
import { writtenJoinOf } from './fillings.ts';

/** What reading a parameter's bounds asks of the inference settling it. */
interface BoundsReading {
  readonly rules: TypeRules;
  readonly boundsOf: (parameter: OpenKey) => VariableBounds;
  readonly callOf: (parameter: OpenKey) => CallVariables | undefined;
}

/**
 * `parameter`'s bounds with what is `settled` substituted into each; a type argument's lower ones
 * `joined` with the literals written open in them as their bases (fillings.ts `writtenJoinOf`).
 */
export function closedBounds(
  parameter: OpenKey,
  settled: Substitution,
  { boundsOf, rules }: BoundsReading,
  guides?: Guides,
): VariableBounds {
  const bounds = boundsOf(parameter);
  if (settled === noSubstitution || settled.size === 0) {
    return bounds;
  }
  const closed = <Each extends Bound>(bound: Each): Each => ({
    ...bound,
    type: substitute(bound.type, settled, rules),
  });
  const written =
    standingParameter(parameter) === undefined
      ? undefined
      : writtenJoinOf(settled, { boundsOf, guides }, rules);
  return {
    equal: bounds.equal === undefined ? undefined : closed(bounds.equal),
    lower: bounds.lower.map((bound) => ({
      ...closed(bound),
      joined: written?.(bound.type),
    })),
    upper: bounds.upper.map(closed),
    converting: bounds.converting,
  };
}

/**
 * `bounds` with what the parameters related to it settled to, so one bounded only by another, as a
 * call's parameter type passed where a joined call's is (design.md §4), settles from it: a related
 * parameter below gives a lower bound, one above an upper bound, made by its own call, so one of
 * another call's is what consumes it; one a condition relates gives it as `related`, as the bound
 * store hands bounds across that relation. Where what is above only `advises`, a variable settling
 * as taken (settle-order.ts), its bounds are the expected type's, set aside where they disagree.
 */
export function withRelatives(
  bounds: VariableBounds,
  related: Related,
  {
    settled,
    callOf,
    advises,
  }: Pick<BoundsReading, 'callOf'> & { readonly settled: Substitution; readonly advises: boolean },
): VariableBounds {
  const { below, above } = related;
  // One that couldn't be settled hands nothing on: the error type would silence what disagrees.
  const settledOf = (relations: Related['below'], source: BoundSource = 'match') =>
    [...relations].flatMap(([key, made]): readonly Bound[] => {
      const type = settled.get(key);
      return type === undefined || type.kind === 'error'
        ? []
        : [handedAcross({ type, source, by: callOf(key) }, made)];
    });
  return {
    ...bounds,
    lower: [...bounds.lower, ...settledOf(below).map(asLower)],
    upper: [...bounds.upper, ...settledOf(above, advises ? 'expected' : 'match')],
  };
}
