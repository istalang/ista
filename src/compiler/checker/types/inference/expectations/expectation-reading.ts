/**
 * What is expected of a system's variable so far, and where its values go (../system-reading.ts),
 * read from outside the system and mutating nothing: a placeholder's readiness, a choice among
 * callees and an open branch's destination all ask it here. A variable tells by its own bounds
 * first, then by what a variable above it tells, then by the siblings bounding that one.
 */

import { substitute } from '../../parts/substitution.ts';
import { openKeysIn } from '../../parts/type-parts.ts';
import type { OpenKey, Type } from '../../type/index.ts';
import { errorType } from '../../type/primitives.ts';
import { aggregateGuides, constructionVariable } from '../settling/aggregate-agreement.ts';
import { typedBounds } from '../shapes.ts';
import { type SystemReading, settlingViewOf, tentativeIn, tentativeOf } from '../system-reading.ts';
import { isAdvice, type LowerBound, type VariableBounds } from '../variable-bounds.ts';
import { anonymousStructExpected } from './anonymous-struct-expectations.ts';

/**
 * Which siblings of a variable tell what is expected of it (`expectationOf`): all of them; those of
 * a type of their own alone, as a `struct{…}`, which gives none, takes the join of the typed values
 * beside it (../shapes.ts `isAnonymousStruct`); or none.
 */
type SiblingsTelling = 'all' | 'typed' | 'none';

/** What of a variable's bounds each way of siblings telling reads (`SiblingsTelling`). */
const siblingsReadings = {
  all: (bounds) => bounds,
  typed: typedBounds,
  none: undefined,
} as const satisfies Record<
  SiblingsTelling,
  ((bounds: VariableBounds) => VariableBounds) | undefined
>;

/** What is expected so far of `type`, open, when it is one of the system's variables (`expectationOf`). */
export function expectationIn(
  type: Type,
  reading: SystemReading,
  siblings: SiblingsTelling = 'all',
): Type | undefined {
  return type.kind === 'variable' && reading.isVariable(type.variable)
    ? expectationOf(type.variable, reading, siblings)
    : undefined;
}

/**
 * What is expected of `variable` so far (i2-scope.md §3): the error type where it met it, as a
 * placeholder an unmade call abandoned did; what it is taken as, else its equality, else an upper
 * bound, the arguments' first; else what a variable it is related to from below is expected to
 * be, or what the `siblings` bounding that one give.
 */
export function expectationOf(
  variable: OpenKey,
  reading: SystemReading,
  siblings: SiblingsTelling = 'all',
): Type | undefined {
  const read = siblingsReadings[siblings];
  return toldFromAbove(variable, reading, {
    own: (each) => ownExpectation(each, reading),
    through: read && ((above) => siblingType(above, reading, read(reading.boundsOf(above)))),
  });
}

/** What `variable` itself tells is expected of it (`expectationOf`), none from a related one. */
function ownExpectation(variable: OpenKey, reading: SystemReading): Type | undefined {
  if (reading.fallbackOf(variable)?.kind === 'error') {
    return errorType;
  }
  const anonymousStruct = anonymousStructExpected(variable, reading, (part) =>
    tentativeIn(part, reading),
  );
  if (anonymousStruct !== undefined) {
    return anonymousStruct;
  }
  const { equal, upper } = reading.boundsOf(variable);
  const bound = equal ?? upper.find((each) => !isAdvice(each)) ?? upper.find(isAdvice);
  return reading.fixedOf(variable) ?? bound?.type;
}

/** What a walk up from a variable reads (`toldFromAbove`). */
interface ToldFromAbove {
  /** What a variable tells itself. */
  readonly own: (variable: OpenKey) => Type | undefined;
  /** What a variable above tells where neither it nor one above it does. */
  readonly through?: ((above: OpenKey) => Type | undefined) | undefined;
}

/**
 * What `variable` tells (`own`), else the first a variable it is related to from below tells, each
 * walked once: a branch that is an item of a literal is told what the item is. Told to be a
 * variable still open, as an equality with one tells it (a function's result fitted through a pack
 * is its exactly, types/fitting/fit/parts.ts), it is told what that one is, as one related to it
 * from below is, and that variable only where nothing tells more.
 */
function toldFromAbove(
  variable: OpenKey,
  reading: SystemReading,
  told: ToldFromAbove,
  seen = new Set<OpenKey>(),
): Type | undefined {
  if (seen.has(variable)) {
    return undefined;
  }
  seen.add(variable);
  const found = told.own(variable);
  const standing = found === undefined ? undefined : openVariableOf(found, reading);
  if (found !== undefined && standing === undefined) {
    return found;
  }
  const above = [
    ...(standing === undefined ? [] : [standing]),
    ...reading.relatedOf(variable).above.keys(),
  ];
  for (const each of above) {
    const fromAbove = toldFromAbove(each, reading, told, seen) ?? told.through?.(each);
    if (fromAbove !== undefined) {
      return fromAbove;
    }
  }
  return found;
}

/** The variable of the system `type` is, whole, where it isn't taken as found yet. */
function openVariableOf(type: Type, reading: SystemReading): OpenKey | undefined {
  const isOpen =
    type.kind === 'variable' &&
    type.memberOf === undefined &&
    reading.isVariable(type.variable) &&
    reading.fixedOf(type.variable) === undefined;
  return isOpen ? type.variable : undefined;
}

/**
 * Where a value of `type`, one of the system's variables, goes (../variable-bounds.ts): what is
 * expected of it (`expectationIn`), else the first type its values convert into. A member's own
 * variable is matched by its consumer first, once its items are given, so the first is where the
 * member goes; one a later match made (a local's further use) is not. Undefined where neither
 * tells.
 */
export function destinationIn(type: Type, reading: SystemReading): Type | undefined {
  return (
    expectationIn(type, reading) ??
    (type.kind === 'variable' && reading.isVariable(type.variable)
      ? convertingOf(type.variable, reading)
      : undefined)
  );
}

/** The first type `variable`'s values convert into, else one told from above (`toldFromAbove`). */
function convertingOf(variable: OpenKey, reading: SystemReading): Type | undefined {
  return toldFromAbove(variable, reading, {
    own: (each) => reading.boundsOf(each).converting[0]?.type,
  });
}

/**
 * What the siblings bounding `variable`, as `bounds` reads them, tell: their tentative type, else,
 * where no one already decides it, their joint aggregate destinations.
 */
function siblingType(
  variable: OpenKey,
  reading: SystemReading,
  bounds: VariableBounds,
): Type | undefined {
  const tentative = tentativeOf(variable, reading, bounds);
  if (tentative !== undefined) {
    return tentative;
  }
  const { lower, upper } = bounds;
  if (
    lower.length < 2 ||
    !lower.some(({ type }) =>
      openKeysIn(type).some((key) => constructionVariable(key) !== undefined),
    )
  ) {
    return undefined;
  }
  const guides = aggregateGuides([variable], settlingViewOf(reading, new Set()));
  const closed: LowerBound[] = [];
  for (const bound of lower) {
    const type = tentativeIn(substitute(bound.type, guides, reading.fitting), reading);
    if (type === undefined) {
      return undefined;
    }
    closed.push({ ...bound, type });
  }
  return reading.join(variable, closed, upper);
}
