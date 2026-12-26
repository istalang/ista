/**
 * Producers of one value that agree on its type (constructs/agreement/agreement.ts) where they
 * stand in a constraint scope that still infers what they agree on
 * (docs/work/done/variance-inference/i2-scope.md §5.1): the branches of an `if` passed to a call
 * not chosen yet, holding a call whose type arguments the call it is passed to infers, or a
 * lambda's tail and `return`s while its result is. Their type is a result variable of the scope,
 * each producer a lower bound of it and what is expected an upper bound, so what they agree on is
 * what the scope settles it to, as agreement decides where settling's own rules can't
 * (`reportedDefault`); once the scope is solved, they are fitted to it, which reports what doesn't
 * fit. A producer checked only as the scope settles, such as a `?` exit inside a bare variant's
 * call, which the scope judges once it knows what is expected of it, is included then: the scope
 * solves every variable after judging every placeholder. Producers of one generic type are linked
 * through one instance of it (shared-instances.ts), so they agree on its arguments.
 */

import type { Diagnostic } from '../../../../foundation/diagnostics/diagnostic.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { BodyContext } from '../../contexts/body/body-context.ts';
import type { Fitting } from '../../types/fitting/fit/index.ts';
import { holdsEach } from '../../types/fitting/join.ts';
import type { Inference } from '../../types/inference/infer.ts';
import { destinationIn, expectationIn, tentativeOf } from '../../types/inference/system-reading.ts';
import { mentionsAnyVariable, producesValue } from '../../types/inference/variables.ts';
import { type Substitution, substitute } from '../../types/parts/substitution.ts';
import { mentionsError, openKeysIn } from '../../types/parts/type-parts.ts';
import type { OpenKey, Type } from '../../types/type/index.ts';
import { errorType } from '../../types/type/primitives.ts';
import { agreedType, inferredResult, type Produced, settleAgreement } from './agreement.ts';
import { placeholderOf } from './placeholders.ts';
import { SharedInstance } from './shared-instances.ts';

/** Producers agreeing on one value's type: whose value, what they are expected to be, and how
 * one that doesn't fit what the others agree on is reported. */
interface Producers {
  readonly node: Expression;
  readonly produced: readonly Produced[];
  readonly expected: Type | undefined;
  readonly mismatch: (span: AnchoredSpan, decided: Type, found: Type) => Diagnostic<AnchoredSpan>;
}

/** The value producers agree on in an open scope: its type, and how a later producer joins it. */
export interface OpenAgreement {
  readonly type: Type;
  /** Bounds the value by one more producer, checked before the scope is solved. */
  readonly include: (produced: Produced) => void;
}

/** What producers agree on once what they mention is settled, if anything. */
export type Agreeing = (settled: Substitution) => Type | undefined;

/**
 * What producers agree on once what they mention is `settled`, as agreement decides it
 * (agreement.ts): a variable they bound settles so where settling's own rules can't decide, so a
 * scope settles it as the producers agree once it does (settle.ts rule 5), `[(k1, 1), (k2, 2)]`
 * on `(String, Int)`.
 */
export function agreedDefault(fitting: Fitting, produced: readonly Produced[]): Agreeing {
  return (settled) => agreedType(settledProducers(fitting, produced, settled), fitting).decided;
}

/** `produced`, each type with what is `settled` in place. */
function settledProducers(
  fitting: Fitting,
  produced: readonly Produced[],
  settled: Substitution,
): readonly Produced[] {
  return produced.map((each) => ({ ...each, type: substitute(each.type, settled, fitting) }));
}

/**
 * `agreedDefault` for producers whose value something may read before they are reported, the
 * branches of an `if` or a `match`, the sides of a `??`, a lambda's `return`s: where one of them
 * can't be a value of what the others agree on, the error type. Completing them reports that one
 * (agreement.ts `settleProduced`), so whatever reads the value they left, a call inferring from it
 * or choosing by it, a member, a template, says nothing more. That is judged by `known`, each
 * producer as its own value reads (`ownValue`), and only once every type there is known, one still
 * open may yet settle on what the others are; and only by a producer the agreement itself reports,
 * a `?` exit being reported at its `?` against what the others agree on.
 */
function reportedDefault(
  fitting: Fitting,
  produced: readonly Produced[],
  known: readonly Produced[],
): Agreeing {
  const agreeing = agreedDefault(fitting, produced);
  return (settled) => {
    const each = settledProducers(fitting, known, settled);
    const { decided } = agreedType(each, fitting);
    const sited = each.filter(({ site }) => site !== undefined);
    const disagree =
      decided !== undefined &&
      !each.some(({ type }) => mentionsAnyVariable(type)) &&
      !holdsEach(decided, sited, fitting);
    return disagree ? errorType : agreeing(settled);
  };
}

/**
 * `produced` as its own value reads so far in `inference`'s system: a literal written in place,
 * whose type is a variable of the scope until it knows where the literal goes
 * (placeholders.ts `freshPartOf`), by what was written, as its bounds join, and so each literal
 * inside it, as a tuple literal's items; any other as it is. Producers nested as one, the branches
 * of an `if` that is a branch, read as each of them where they join to nothing: they disagree
 * among themselves. Read as the producer joins the agreement: once the agreement's variable is
 * taken as the literal's, the literal's bounds hold the other producers' too and join to nothing.
 */
function ownValues(inference: Inference, produced: Produced): readonly Produced[] {
  const { type } = produced;
  const lower = type.kind === 'variable' ? ownBounds(inference, type.variable, new Set()) : [];
  const own = ownType(inference, type, new Set());
  if (own.kind === 'variable' && lower.length > 1) {
    return lower.map((bound) => ({ ...produced, type: bound.type }));
  }
  return [own === type ? produced : { ...produced, type: own }];
}

/** The lower bounds of `key`, a written value's variable, each as written so far (`ownType`). */
function ownBounds(inference: Inference, key: OpenKey, seen: ReadonlySet<OpenKey>) {
  if (!producesValue(key) || seen.has(key)) {
    return [];
  }
  const inside = new Set(seen).add(key);
  return inference.reading
    .boundsOf(key)
    .lower.map((bound) => ({ ...bound, type: ownType(inference, bound.type, inside) }));
}

/**
 * `type` with each variable of a written value it mentions as written so far (`ownValues`), each
 * of its lower bounds read so first; one whose bounds tell nothing, or in `seen`, stays.
 */
function ownType(inference: Inference, type: Type, seen: ReadonlySet<OpenKey>): Type {
  const { reading } = inference;
  const written = new Map<OpenKey, Type>();
  for (const key of openKeysIn(type).filter((each) => producesValue(each) && !seen.has(each))) {
    const lower = ownBounds(inference, key, seen);
    const own = tentativeOf(key, reading, { ...reading.boundsOf(key), lower });
    if (own !== undefined) {
      written.set(key, ownType(inference, own, new Set(seen).add(key)));
    }
  }
  return written.size === 0 ? type : substitute(type, written, reading.fitting);
}

/**
 * The type `produced` agree on in the current scope, unless what they are expected to be is known
 * whole: the result variable `node` stands for, a member of the scope settled as they agree, which
 * fits them to what it settled to once it is solved; undefined otherwise, for them to agree at
 * once on what is expected, each still open in the scope fitted to it once the scope settles.
 */
export function openAgreement(
  context: BodyContext,
  { node, produced: given, expected, mismatch }: Producers,
): OpenAgreement | undefined {
  const { scopes } = context;
  const isKnown = expected !== undefined && !scopes.holds(expected);
  if (!scopes.isOpen || isKnown) {
    return undefined;
  }
  const { inference, type } = placeholderOf(context, node);
  const produced: Produced[] = [];
  const known: Produced[] = [];
  const shared = new SharedInstance(context, node);
  const add = (each: Produced) => {
    produced.push(each);
    known.push(...ownValues(inference, each));
    inference.matchArgument(type, each);
    shared.note(each);
  };
  given.forEach(add);
  shared.link();
  const include = (each: Produced) => {
    add(each);
    shared.link();
  };
  if (expected !== undefined) {
    inference.match(expected, type);
  }
  const agreeing = reportedDefault(context.checker.fitting, produced, known);
  const complete = () => {
    const settled = produced.map((each) => ({ ...each, type: inference.solved(each.type) }));
    const agreed = inference.solved(type);
    const decided = agreementTarget(context.checker.fitting, inference, {
      type,
      settled: agreed,
      produced: settled,
    });
    return settleAgreement(context, settled, decided, mismatch) ?? agreed;
  };
  const settling = {
    admits: () => true,
    widenJoin: (_key: unknown, joined: Type) =>
      inferredResult(joined, produced, context.checker.fitting),
    defaultOf: (_key: unknown, settled: Substitution) => agreeing(settled),
  };
  return { type: scopes.join({ node: undefined, inference, type, settling, complete }), include };
}

/** A variable producers bound in a scope, what it settled to, and what they produced, solved. */
interface Agreed {
  readonly type: Type;
  readonly settled: Type | undefined;
  readonly produced: readonly Produced[];
}

/**
 * What producers joined in `inference`'s scope agree on once it settles, for the variable they
 * bound (§8.1, §10.1): what it settled to where something expects it, as an expected type decides,
 * or where that holds every producer; else where they go (`destinationIn`), solved, so the one that
 * doesn't fit is the error where it stands; else nothing, and they agree on their own, which
 * reports what disagrees. Neither the error type nor a destination holding it says where they go.
 */
export function agreementTarget(
  fitting: Fitting,
  inference: Inference,
  { type, settled, produced }: Agreed,
): Type | undefined {
  const isSettled = settled !== undefined && settled.kind !== 'error';
  if (
    isSettled &&
    (expectationIn(type, inference.reading) !== undefined || holdsEach(settled, produced, fitting))
  ) {
    return settled;
  }
  const destination = destinationIn(type, inference.reading);
  const solved = destination === undefined ? undefined : inference.solved(destination);
  return solved === undefined || mentionsError(solved) ? undefined : solved;
}
