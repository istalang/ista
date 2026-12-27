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
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { BodyContext, Chains } from '../../../contexts/body/body-context.ts';
import type { BodyRecords } from '../../../contexts/body/body-records.ts';
import type { Passes, PassTable } from '../../../contexts/passes/passes.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { differenceOf, meetOf, optionalOf } from '../../../types/algebra/index.ts';
import { joinOf } from '../../../types/fitting/join.ts';
import { besidePossibleNone, unwrapped } from '../../../types/fitting/unwrapped.ts';
import { closed } from '../../../types/inference/variables.ts';
import { typeText } from '../../../types/text/type-text.ts';
import type { Type } from '../../../types/type/index.ts';
import { isPrimitive, noneType } from '../../../types/type/primitives.ts';
import { producedBy, settleAgreement } from '../../agreement/agreement.ts';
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
  readonly #links: BodyRecords['chains'];

  constructor(passes: Passes, links: BodyRecords['chains']) {
    this.#bases = passes.table((type, by) => by.type(type));
    this.#carried = passes.table((type, by) => by.type(type));
    this.#links = links;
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
 * `a ?? b`: the value inside `a` and `b` agree as a `match`'s arms do (§10.1, §10.4), `??` opening
 * a scope as one does (scope-protocol.ts): on what the two join to, the value inside only guiding
 * `b` as a value beside another does (§8.1), so `xs ?? []` is `xs`'s array and
 * `maybe() ?? (if c: "other" else: level())` a `String`; where a known expected type doesn't take
 * their join, on what of it holds both. A side nothing holds is reported at its own place, as a
 * branch is. `a` settles on its own first: whether it is an optional decides what `??` does.
 */
export function checkNullish(context: BodyContext, node: Binary, expected: Type | undefined): Type {
  const { checker, scopes } = context;
  const known = closed(expected);
  const left = scopes.suspended(() => {
    const read = context.expression(
      node.left,
      known === undefined ? undefined : optionalOf(known, checker.typeRules),
    );
    // Whether the left side is an optional decides what `??` does: chosen now (Rule 2).
    return { node: node.left, type: scopes.choosing(read, node) };
  });
  const stopped = stoppedOperation(context, node, [left]);
  if (stopped !== undefined) {
    context.expression(node.right);
    return stopped;
  }
  const inner = optionalOperand(context, left, node.operator) ?? left.type;
  const right = context.part(node.right, expected);
  // The flow branches before the left side's fit, which says what is inside (rules/flow), so it is
  // fitted here whatever the two agree on, and the agreement reports the right side alone.
  const present = { ...producedBy(context, node.left, inner), site: undefined };
  const produced = [present, producedBy(context, node.right, right)];
  const mismatch = (span: AnchoredSpan, agreed: Type, found: Type) =>
    checkerDiagnostics.typeMismatch(span, typeText(agreed), typeText(found));
  const open = openAgreement(context, { node, produced, expected, mismatch });
  if (open !== undefined) {
    scopes.whenSolved((solve) => context.fit(inner, solve(open.type), node.left));
    return open.type;
  }
  // What the two join to gives the result where it fits what is expected, which decides otherwise.
  const joined = joinOf(produced, checker.fitting);
  const fits =
    joined !== undefined && known !== undefined && checker.fitOf(joined, known) !== undefined;
  const decided = settleAgreement(context, produced, fits ? undefined : known, mismatch) ?? inner;
  context.fit(inner, decided, node.left);
  return decided;
}
