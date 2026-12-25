/**
 * The operators on optionals (§10.4): `a?.b`, `a?.m()`, `a?->b` and `a ?? b`; `a!` is `a ??` a
 * panic (checker/constructs/desugaring/unwrap.ts), so a chain before it is unwrapped whole: `a?.b!`
 * is `(a?.b)!`.
 *
 * - `?.` and `?->` (with `?.[` and `?.(`) start an optional chain. Every link after one (`.c`,
 *   `.0`, `[i]`, `.m()`, `->c`) works on the value inside, and the whole chain yields `none` as
 *   soon as one of them meets `none`; parentheses end a chain, and so does a prefix `*`. The
 *   chain's value is wrapped into `T?` once, at its last link, unless it already is optional, so
 *   results never nest.
 * - A value read through `?.` or `?->` is a copy (§7.2), so a chain is never a place: it isn't
 *   assigned to, and a method taking `&self` isn't called through it.
 * - `a ?? b` is the value inside `a`, else `b`, evaluated only then. `b` may be a `T`, giving a
 *   `T`, or a `T?`, giving a `T?`, so `a ?? b ?? c` reads left to right.
 * - Both work on a type that may hold `none` (`besidePossibleNone`): an optional, a type whose `any`
 *   member took `None` whole, such as `any(Sendable)`, or a type parameter. On one that never does
 *   they do nothing, and are warned of (proposal 19, Rule 4): `5 ?? f()` is `5`, never calling `f`,
 *   and a chain's value is still optional.
 */

import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import {
  type ChainStep,
  chainStepOf,
  isOptionallyChained,
  isOptionalStep,
} from '../../../../syntax/expressions/access/chains.ts';
import type { Expression } from '../../../../syntax/expressions/index.ts';
import type { Binary } from '../../../../syntax/expressions/operators/nodes.ts';
import type { SyntaxNode } from '../../../../syntax/tree/index.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import { parentOf } from '../../../../syntax/tree/traversal.ts';
import type { BodyContext, Chains } from '../../../contexts/body/body-context.ts';
import type { Pass, Passes, PassTable } from '../../../contexts/passes/passes.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import type { ChainLink } from '../../../surface/body/checked-body.ts';
import { differenceOf, meetOf, optionalOf } from '../../../types/algebra/index.ts';
import { type Joining, joinOf } from '../../../types/fitting/join.ts';
import { numericEvidence, type TypedProducer } from '../../../types/fitting/producer.ts';
import { besidePossibleNone, unwrapped } from '../../../types/fitting/unwrapped.ts';
import { closed } from '../../../types/inference/variables.ts';
import { typeText } from '../../../types/text/type-text.ts';
import type { Type } from '../../../types/type/index.ts';
import { isPrimitive, noneType } from '../../../types/type/primitives.ts';
import { expectedHolder, type Produced, producedBy } from '../../agreement/agreement.ts';
import { openAgreement } from '../../agreement/open-agreement.ts';
import { type StoppingOperand, stoppedOperation } from '../stopped-operations.ts';

/**
 * The links of optional chains in one body: what each one's step works on, and the value it
 * carries along its chain, which the chain wraps if it ends there. A link's step, and whether it
 * continues a chain, are read from syntax (`chainStepOf`, `isOptionallyChained`), so both are known
 * before its target is checked.
 *
 * A link's handler reads its target through `target` and nothing else: every expression's type
 * passes through `linked` (BodyChecker.expression), so no link kind can leave its chain unrecorded.
 * A target outside an optional chain joins the scope of what reads it, as an argument does (§8.1),
 * a bare variable settled now, as nothing is found on one: a member's only as far as its head
 * (`Scopes.headed`), its arguments left to the call, as its plain call leaves them (§6.2); a
 * chain's links read theirs settled, the chain's base recorded from it.
 */
export class OptionalChains implements Chains {
  /** The type each link's step works on, recorded when its handler reads its target. */
  readonly #bases: PassTable<Expression, Type>;
  readonly #carried: PassTable<Expression, Type>;
  readonly #links: PassTable<Expression, ChainLink>;

  constructor(passes: Passes) {
    this.#bases = passes.table((type, by) => by.type(type));
    this.#carried = passes.table((type, by) => by.type(type));
    this.#links = passes.table((link, by) => by.chain(link));
  }

  target(context: BodyContext, link: Expression): Type {
    const step = chainStepOf(link);
    if (step === undefined) {
      unreachable(`A ${link.kind} is no link; the checker asked the wrong node.`);
    }
    if (!isOptionallyChained(link)) {
      const read = context.expression(step.target);
      return step.operator === '.'
        ? context.scopes.headed(read, step.target)
        : context.scopes.choosing(read, step.target);
    }
    const base = this.#baseOf(context, step, context.settled(step.target));
    this.#bases.set(link, base);
    return base;
  }

  /**
   * The type of `node`, whose handler gave `value`: for a link of a chain, the chain's value so
   * far, wrapped into `T?` unless already optional; `value` itself for any other expression.
   */
  linked(context: BodyContext, node: Expression, value: Type): Type {
    const base = this.#bases.get(node);
    if (base === undefined) {
      return value;
    }
    this.#carried.set(node, value);
    this.#links.set(node, { base, carried: value });
    return value.kind === 'error' || unwrapped(value, context.checker.typeRules) !== undefined
      ? value
      : optionalOf(value, context.checker.typeRules);
  }

  chainOf(link: Expression, pass?: Pass): ChainLink | undefined {
    return this.#links.get(link, pass);
  }

  #baseOf(context: BodyContext, step: ChainStep, targetType: Type): Type {
    const carried = this.#carried.get(step.target) ?? targetType;
    if (!isOptionalStep(step) || carried.kind === 'error' || isPrimitive(carried, 'Never')) {
      return carried;
    }
    return optionalOperand(context, { node: step.target, type: carried }, step.operator) ?? carried;
  }
}

/**
 * What the optional operator `operator` works on in `operand`: the value beside `none`; undefined
 * where `operand` never holds `none`, reported as redundant, so the operator gives it as it is.
 * Where it may, its test for `none` is recorded (`testsForNone`).
 */
function optionalOperand(
  context: BodyContext,
  operand: StoppingOperand,
  operator: string,
): Type | undefined {
  const inner = besidePossibleNone(operand.type, context.checker.typeRules);
  if (inner === undefined) {
    reportRedundant(context, operand, operator);
    return undefined;
  }
  testsForNone(context, operand);
  return inner;
}

/** Reports `operator` on `operand`, which never holds `none`, as doing nothing (5406). */
export function reportRedundant(
  context: BodyContext,
  operand: StoppingOperand,
  operator: string,
): void {
  const found = typeText(operand.type);
  context.report(checkerDiagnostics.redundantOptional(operand.node.span, operator, found));
}

/**
 * Records the test for `none` an optional operator makes of `operand`, which an instantiation
 * decides by its routes (surface/body/decisions.ts): `t?.x` on a `T` made `None` never reads `x`.
 */
export function testsForNone(context: BodyContext, operand: StoppingOperand): void {
  const rules = context.checker.typeRules;
  context.decisions.test(operand.node, {
    holding: [differenceOf(operand.type, noneType, rules)],
    failing: [meetOf(operand.type, noneType, rules)],
  });
}

/**
 * `a ?? b`: its two sides agree as a `match`'s arms do (§10.1), on the first of the value inside
 * `a`, `a`'s own optional and what the two join to that holds both and fits what is expected; else
 * on what of the expected type holds both (an `Int` and a `String` into `Int | String`). Where
 * nothing holds both, `b` is reported against the value inside.
 *
 * Its sides settle on their own, with no scope current, as a boundary's do (scope-protocol.ts).
 * Only where they have no type of their own to agree on and nothing known is expected are they
 * left to the scope `??` is passed in as a call's argument, which settles what they agree on
 * (constructs/agreement/open-agreement.ts). Sides that join are never left to it: a program
 * accepted with their join keeps every type it recorded, and so its fingerprints.
 */
export function checkNullish(context: BodyContext, node: Binary, expected: Type | undefined): Type {
  const { scopes } = context;
  // Each side settles on its own, so reads of `expected` what a check outside a scope does.
  const known = closed(expected);
  const sides = scopes.suspended(() => nullishSides(context, node, known));
  if (sides.agreed !== undefined) {
    return sides.agreed;
  }
  const { produced, fallback } = sides;
  if (known === undefined && isCallArgument(context, node)) {
    const mismatch = (span: AnchoredSpan, agreed: Type, found: Type) =>
      checkerDiagnostics.typeMismatch(span, typeText(agreed), typeText(found));
    const open = openAgreement(context, { node, produced, expected, mismatch });
    if (open !== undefined) {
      return open.type;
    }
  }
  return scopes.suspended(() => fitSides(context, node, produced, fallback));
}

/**
 * Whether `node` is written as a call's argument, in parentheses or by name too. Only there are
 * sides with nothing to agree on left to the scope: a call's parameter may hold both, where a
 * member read or a template part would only report the unsettled type again.
 */
function isCallArgument(context: BodyContext, node: Expression): boolean {
  const tree = context.checker.inputs.treeOf(context.module);
  let child: SyntaxNode = node;
  let parent = parentOf(tree, child);
  while (parent?.kind === 'Parenthesized' || parent?.kind === 'NamedArgument') {
    child = parent;
    parent = parentOf(tree, child);
  }
  return parent?.kind === 'Call' && parent.callee !== child;
}

/** The sides of a `??`: what they agreed on, or, where nothing held both, what each produced. */
type NullishSides =
  | { readonly agreed: Type }
  | {
      readonly agreed?: undefined;
      readonly produced: readonly [Produced, Produced];
      /** What they are fitted to where no scope takes them: their join, else the value inside. */
      readonly fallback: Type;
    };

/** Checks both sides of `node`, fitting them to what they agree on with `known` expected. */
function nullishSides(context: BodyContext, node: Binary, known: Type | undefined): NullishSides {
  const { checker } = context;
  const read = context.expression(
    node.left,
    known === undefined ? undefined : optionalOf(known, checker.typeRules),
  );
  // Whether the left side is an optional decides what `??` does: chosen now (Rule 2).
  const whole = context.scopes.choosing(read, node);
  const left = { node: node.left, type: whole };
  const stopped = stoppedOperation(context, node, [left]);
  if (stopped !== undefined) {
    context.expression(node.right);
    return { agreed: stopped };
  }
  const inner = optionalOperand(context, left, node.operator) ?? whole;
  const right = context.expression(node.right, known ?? inner);
  const produced = [
    producedBy(context, node.left, inner),
    producedBy(context, node.right, right),
  ] as const;
  // The value inside, else the whole optional, where it holds `b`; else what the two join to.
  const direct = [inner, whole].find((each) => checker.fitValue(produced[1], each) !== undefined);
  const own = direct ?? joinOf(produced, checker);
  const fits =
    own !== undefined && (known === undefined || checker.fitOf(own, known) !== undefined);
  const agreed =
    numericResult(checker, produced[0], produced[1], known) ??
    (fits ? own : undefined) ??
    (known === undefined ? undefined : expectedHolder(known, produced, checker));
  return agreed === undefined
    ? { produced, fallback: own ?? inner }
    : { agreed: fitSides(context, node, produced, agreed) };
}

/** Fits both sides of `node` to `decided`, which it gives. */
function fitSides(
  context: BodyContext,
  node: Binary,
  [present, fallback]: readonly [Produced, Produced],
  decided: Type,
): Type {
  context.fit(fallback.type, decided, node.right);
  context.fit(present.type, decided, node.left);
  return decided;
}

/** A numeric destination can construct either result while the optional still branches. */
function numericResult(
  checker: Joining,
  present: TypedProducer,
  fallback: TypedProducer,
  expected: Type | undefined,
): Type | undefined {
  if (
    expected === undefined ||
    (numericEvidence(present, checker.fitting) === undefined &&
      numericEvidence(fallback, checker.fitting) === undefined)
  ) {
    return undefined;
  }
  const left = checker.fitValue(present, expected);
  const right = checker.fitValue(fallback, expected);
  return left !== undefined &&
    right !== undefined &&
    (left.conversion.kind === 'numeric' || right.conversion.kind === 'numeric')
    ? expected
    : undefined;
}
