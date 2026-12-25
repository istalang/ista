/**
 * The lend rule over one checker's program (§7.3; proposal 25B, rule 7): what each call does with
 * the places it is passed by `&` (call-lends.ts), read off the flows of a module's functions and
 * the closures they make, and what the functions they call do with theirs (their summaries).
 *
 * - **After the items' checks:** it reads the flows checking built and the summaries static
 *   lifetimes sums up (`summaryAt`), so a module's check runs it beside lifetimes.
 * - **Reported per function,** an entry each, so an edit inside one body reports that body anew.
 */

import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import type { CheckerDiagnostic } from '../../contexts/diagnostic-about.ts';
import type { FlowFunction } from '../../surface/flow/flow-ir.ts';
import { codeFlowsOf, hasBody, nestedFlowsOf } from '../flow/function-code.ts';
import { type FunctionRule, functionRule } from '../flow/function-rule.ts';
import type { Lifetimes } from '../lifetimes/lifetimes.ts';
import { callLendDiagnostics, type FlowCall, type LendReader } from './call-lends.ts';

export class Lends {
  readonly #checker: CheckerContext;
  readonly #lifetimes: Pick<Lifetimes, 'summaryAt' | 'closureSummaryOf'>;
  /** Reports what the rule finds in the functions of a module's items. */
  readonly check: FunctionRule;

  constructor(
    checker: CheckerContext,
    lifetimes: Pick<Lifetimes, 'summaryAt' | 'closureSummaryOf'>,
  ) {
    this.#checker = checker;
    this.#lifetimes = lifetimes;
    this.check = functionRule(checker, 'lend reports', (declaration) => this.#found(declaration));
  }

  /**
   * Each call of `declaration`'s code, and of the closures it makes, that breaks a lend; a function
   * written with no body lends nothing, its defaults' calls included.
   */
  #found(declaration: FunctionDeclaration): readonly CheckerDiagnostic[] {
    if (!hasBody(declaration)) {
      return [];
    }
    const reader: LendReader = {
      checker: this.#checker,
      lifetimes: this.#lifetimes,
      closureSummaryOf: (closure) => this.#lifetimes.closureSummaryOf(declaration, closure),
    };
    return codeFlowsOf(this.#checker, declaration)
      .flatMap((own) => [own, ...nestedFlowsOf(own)])
      .flatMap((flow) => callsOf(flow).flatMap((call) => callLendDiagnostics(reader, flow, call)));
  }
}

/** The calls `flow` makes, each a call of a function or of a function value. */
function callsOf(flow: FlowFunction): readonly FlowCall[] {
  return flow.blocks.flatMap(({ operations }) =>
    operations.filter(
      (operation): operation is FlowCall => operation.op === 'call' || operation.op === 'callValue',
    ),
  );
}
