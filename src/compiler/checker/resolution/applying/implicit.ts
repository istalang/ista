/**
 * Calls the language makes on its own (§4.2, §10.2, §8.2, §11.3): what a construct means as calls
 * that no call written in the source stands for.
 *
 * - A `for`, a comprehension and a spread call `iterate`; writing an element and a map literal of
 *   another declared type call `op_setIndex` (and `default`); orderings (`<`, `<=`, `>`, `>=`, and
 *   struct field orderings in patterns) call `op_compare`; and `in` and `not in` call `includes`. A
 *   program may define these for its own types, so they are found like a written call's function:
 *   in scope, through argument-dependent lookup, and among the requirements of type parameters
 *   (§8.2, §13.1).
 * - Constructs backed by prelude-owned helpers (array patterns' `length`, `_patternItem`,
 *   `_patternRest` and `op_compare`, and range patterns' `op_compare`) go through `preludeCall`: the
 *   prelude is a toolchain invariant, so a missing or inapplicable prelude helper is
 *   `unreachable`.
 * - Every implicit call chooses, instantiates, fits wrappable operands and records under one rule:
 *   ambiguity (`5003`) and unmet trait constraints (`5101`) are reported as on a written call, and
 *   the construct's `failure` callback reports only when no candidate takes the arguments (`none`).
 * - Each call is recorded under the node of its construct and its role there, for lowering
 *   (check.ts, `CheckedBody.implicitCallOf`), and fills its callee's context as a written call does
 *   (applying/context-provisions.ts), its provisions recorded under that node.
 */

import type { Diagnostic } from '../../../../foundation/diagnostics/diagnostic.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { directFunction } from '../../../binder/function-names.ts';
import type { Expression } from '../../../syntax/expressions/index.ts';
import type { ImplicitOperator } from '../../../syntax/expressions/operators/calling.ts';
import { binaryOperators } from '../../../syntax/expressions/operators/index.ts';
import type { NodeOf } from '../../../syntax/tree/node.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { BodyContext } from '../../contexts/body/body-context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { ImplicitRole, ResolvedSite } from '../../surface/calls/call-sites.ts';
import type { MadeCall } from '../../surface/calls/call-walks.ts';
import type { ResolvedCall } from '../../surface/calls/resolved-call.ts';
import { typeText } from '../../types/text/type-text.ts';
import type { Type } from '../../types/type/index.ts';
import { type Candidate, topLevelCandidates } from '../choosing/candidates.ts';
import { type AppliedCall, applyCall, type CallToMake } from './applied-call.ts';
import { judgedCall } from './call-marks.ts';
import {
  type CalleeCall,
  calleeContextOf,
  captureProviders,
  fillCalleeContext,
} from './context-provisions.ts';

/** Records `call` as the one the language makes at `node` in `role`, beside its other roles'. */
export function recordImplicit(
  context: BodyContext,
  node: NodeOf<string>,
  role: ImplicitRole,
  call: ResolvedCall,
): void {
  const { implicit } = context.records;
  implicit.set(node, new Map([...(implicit.get(node) ?? []), [role, call]]));
}

/** Every implicit call of `made`, a body's by construct, with its construct and role. */
export function implicitCalls(
  made: readonly (readonly [NodeOf<string>, ReadonlyMap<ImplicitRole, ResolvedCall>])[],
): readonly MadeCall[] {
  return made.flatMap(([site, roles]) =>
    [...roles.entries()].map(([role, call]) => ({ kind: 'call', site, call, role }) as const),
  );
}

/** An implicit call: its construct and role, the function name, its candidates and arguments. */
export interface ImplicitRequest extends CallToMake {
  readonly node: NodeOf<string>;
  readonly span?: AnchoredSpan;
  readonly role: ImplicitRole;
  readonly operator?: string;
  /** What to report when no single function takes the arguments. */
  readonly failure: () => Diagnostic<AnchoredSpan>;
}

/** An operand of an implicit operator call; `node` is given when it may be wrapped to fit. */
interface ImplicitOperand {
  readonly type: Type;
  readonly node: Expression | undefined;
}

/** An operator call (`op_compare` or `includes`) recorded as an implicit call at `node`. */
interface ImplicitOperatorRequest {
  readonly node: NodeOf<string>;
  readonly span?: AnchoredSpan;
  readonly operator: ImplicitOperator;
  readonly arguments: readonly [ImplicitOperand, ImplicitOperand];
}

/** A call the language makes on a prelude function it owns, whose absence is a toolchain bug. */
interface PreludeRequest {
  readonly node: NodeOf<string>;
  readonly role: ImplicitRole;
  readonly name: string;
  readonly arguments: readonly Type[];
  readonly expected?: Type;
}

/** The prelude's functions of `name`, the only candidates of the language's own machinery. */
function preludeCandidates(context: BodyContext, name: string): readonly Candidate[] {
  return context.checker.languageFunctions('prelude', name).map(directFunction);
}

/** Makes a prelude-owned implicit call and records it under its node and role. */
export function preludeCall(context: BodyContext, request: PreludeRequest): Type | undefined {
  return implicitCall(context, {
    node: request.node,
    role: request.role,
    candidates: preludeCandidates(context, request.name),
    arguments: request.arguments.map((type) => ({ type, passing: 'value' })),
    ...(request.expected === undefined ? {} : { expected: request.expected }),
    failure: () =>
      unreachable(
        `The prelude's '${request.name}' failed for ${request.role} (${request.arguments.map(typeText).join(', ')}).`,
      ),
  });
}

/**
 * Makes an operator's `op_compare` or `includes` call and records it under `request.node`, fitting
 * any wrappable operand to its parameter.
 */
export function implicitOperatorCall(
  context: BodyContext,
  request: ImplicitOperatorRequest,
): Type | undefined {
  const { operator, arguments: operands } = request;
  const { meaning } = binaryOperators[operator];
  const types = operands.map(({ type }) => type);
  const span = request.span ?? request.node.span;
  return implicitCall(context, {
    node: request.node,
    span,
    role: meaning.kind === 'membership' ? 'includes' : 'compare',
    operator,
    candidates: topLevelCandidates(context.checker, context.module, meaning.function, types),
    arguments: operands.map((operand) => ({ ...operand, passing: 'value' })),
    failure: () => checkerDiagnostics.operatorTypes(span, operator, types.map(typeText)),
  });
}

/**
 * Makes the call `request` asks for and records it under its node and role; the result's type,
 * or undefined after reporting why no call could be made.
 */
export function implicitCall(context: BodyContext, request: ImplicitRequest): Type | undefined {
  const applied = applyImplicitCall(context, request);
  if (applied !== undefined) {
    recordImplicitCall(context, request, applied);
  }
  return applied?.result;
}

/**
 * Makes the call `request` asks for without recording it, so its construct reads what it made
 * before `recordImplicitCall` judges and records it; undefined after `none`, by default reporting
 * why none could be made.
 */
export function applyImplicitCall(
  context: BodyContext,
  request: ImplicitRequest,
  none: () => void = () => context.report(request.failure()),
): AppliedCall | undefined {
  return applyCall(context, {
    ...request,
    span: request.span ?? request.node.span,
    name: request.operator ?? request.candidates[0]?.declaration.name.text ?? request.role,
    none,
  });
}

/**
 * Judges the call `applied`, made as `request` asked, by its kind, and records it. Made at once, it
 * captures what provides it only once chosen, unlike a written call; none passes a spread, so none
 * fills a context of one.
 */
export function recordImplicitCall(
  context: BodyContext,
  request: Pick<ImplicitRequest, 'node' | 'span' | 'role'>,
  applied: AppliedCall,
): void {
  captureProviders(context, [calleeContextOf(context, applied)]);
  recordCall(context, { ...applied, ...request, span: request.span ?? request.node.span });
}

/**
 * A chosen function, instantiated, at the node calling it: a written call's, or any where the
 * language makes it, in the `role` it does (§10.2).
 */
type MadeCallAt = Pick<AppliedCall, 'application' | 'instantiation'> & {
  readonly span: AnchoredSpan;
  /** A method call's receiver, recorded with the call, as lowering passes it first (§6.2). */
  readonly receiver?: Expression | undefined;
} & (
    | { readonly node: ResolvedSite; readonly role?: ImplicitRole | undefined }
    | { readonly node: NodeOf<string>; readonly role: ImplicitRole }
  );

/**
 * Records the call `made`, where its code's mark lets it make it (§9.1), the code being the
 * function checked, which settling a scope runs in again (wiring/body/scopes/body-scopes.ts), and
 * fills its function's context, a spread among its arguments (`argumentOf`, by number) filling one
 * whole. That it may be made at all, since only the runtime calls a `dispose` (§16), is checked
 * once the body is (rules/disposal/disposal.ts).
 */
export function recordCall(
  context: BodyContext,
  made: MadeCallAt,
  argumentOf: CalleeCall['argumentOf'] = () => undefined,
): void {
  const { span, receiver, application, instantiation } = made;
  const frame = context.functions.current;
  const call = judgedCall(context, { at: span, frame, application, instantiation });
  const recorded = receiver === undefined ? call : { ...call, receiver };
  if (made.role === undefined) {
    context.records.calls.set(made.node, recorded);
  } else {
    recordImplicit(context, made.node, made.role, recorded);
  }
  fillCalleeContext(context, { site: made.node, span, application, instantiation, argumentOf });
}
