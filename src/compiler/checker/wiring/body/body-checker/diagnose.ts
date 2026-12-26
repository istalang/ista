/**
 * Use diagnostics run after inference commits its targets, so trial overloads and abandoned
 * conversions cannot warn. A use is judged where the source selects a declaration, even when
 * the language made the call or the function value will be invoked later.
 */

import type { ValueCalls } from '../../../constructs/expressions/calls/value-calls.ts';
import type { BodyContext } from '../../../contexts/body/body-context.ts';
import { noteFunctionUses } from '../../../rules/annotations/uses.ts';
import { checkDisposeUses } from '../../../rules/disposal/disposal.ts';
import { checkDropped } from '../../../rules/disposal/dropped.ts';
import type { FlowRoot } from '../../../rules/flow/build/index.ts';
import { noteUnwrittenInstantiations } from '../../../rules/reach/unwritten-instantiations.ts';
import { checkTestingCalls } from '../../../rules/testing/index.ts';
import type { CheckedBody } from '../../../surface/body/checked-body.ts';

export function diagnoseBody(
  context: BodyContext & { readonly valueCalls: ValueCalls },
  body: CheckedBody,
  roots: readonly FlowRoot[],
): void {
  const calls = context.records.calls.entries();
  const named = [...calls, ...context.records.functionValues.entries()];
  checkDisposeUses(context, named, checkTestingCalls(context, calls));
  const made = body.madeCalls();
  noteFunctionUses(context, made, context.valueCalls.localUses());
  noteUnwrittenInstantiations(context, body);
  for (const { root } of roots) {
    checkDropped(context, body.flowOf(root, context.checker));
  }
}
