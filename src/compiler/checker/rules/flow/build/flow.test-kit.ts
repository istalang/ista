/**
 * What the flow's tests share: the flow of a function written as a test's source.
 */

import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import { bodyOf } from '../../../../syntax/tree/index.ts';
import { functionNamed, inFunction } from '../../../check.test-kit.ts';
import type { Checker } from '../../../check.ts';
import type { FlowFunction } from '../../../surface/flow/flow-ir.ts';
import { checkProgram } from '../../../wiring/program/program-checking.ts';

/** The flow of `subject`, the function `body` is written in, after `declarations`. */
export function subjectFlow(body: string, declarations: readonly string[] = []): FlowFunction {
  return checkedSubject([...declarations, inFunction(body)].join('\n')).flow;
}

/** The function `subject` that `source` declares, its flow, and the checker that built it. */
export function checkedSubject(source: string): {
  readonly flow: FlowFunction;
  readonly checker: Checker;
  readonly subject: FunctionDeclaration;
} {
  const program = stdProgramOf({ main: source });
  const checker = checkProgram(program);
  const tree = program.modules.get(idOf('main'))?.tree;
  const subject = functionNamed(program, 'subject', 'main');
  const checked = checker.bodyOf(subject);
  const block = tree === undefined ? undefined : bodyOf(tree, subject);
  if (checked === undefined || block === undefined) {
    throw new Error('The subject was never checked.');
  }
  return { flow: checked.flowOf(block, checker), checker, subject };
}
