/**
 * Recording a call made (§6.1, §10.2): the one way a chosen function, instantiated, becomes a
 * record of its body, a call written in the source (resolution/calls/resolve/index.ts) or one the
 * language makes for a construct (implicit.ts). Each is judged by the call rule where it is made
 * (call-marks.ts), recorded under its node, or under its node and role where the language makes
 * it, and fills its function's context (context-provisions.ts).
 */

import type { Expression } from '../../../syntax/expressions/index.ts';
import type { NodeOf } from '../../../syntax/tree/node.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { BodyContext } from '../../contexts/body/body-context.ts';
import {
  type ImplicitRole,
  type ResolvedSite,
  writtenCalleeOf,
} from '../../surface/calls/call-sites.ts';
import type { ResolvedCall } from '../../surface/calls/resolved-call.ts';
import type { AppliedCall } from './applied-call.ts';
import { judgedCall } from './call-marks.ts';
import { type CalleeCall, fillCalleeContext } from './context-provisions.ts';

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
  const written = writtenCalleeOf(made.node);
  const call = judgedCall(context, { at: span, frame, written, application, instantiation });
  const recorded = receiver === undefined ? call : { ...call, receiver };
  if (made.role === undefined) {
    context.records.calls.set(made.node, recorded);
  } else {
    recordImplicit(context, made.node, made.role, recorded);
  }
  fillCalleeContext(context, { site: made.node, span, application, instantiation, argumentOf });
}
