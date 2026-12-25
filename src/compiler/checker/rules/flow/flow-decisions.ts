/**
 * What checking decides of which code of a body runs (§4.2, §11.1), recorded per pass as every record of
 * a node is (passes.ts): a branch or case a condition its operands' types decide rules out, the
 * operands an operation runs before one with no value stops it, and of each test and condition the
 * value it always has and the types its routes learn (surface/body/decisions.ts), which an
 * instantiation decides it by. Lowering reads them, so nothing ruled out is lowered.
 */

import type { Expression } from '../../../syntax/expressions/index.ts';
import type { BodyRecords } from '../../contexts/body/body-records.ts';
import type { DecisionRecord } from '../../contexts/body/unit-records.ts';
import type { DecidedNode, Decision, TestRoutes } from '../../surface/body/decisions.ts';

/** No decision: nothing fixed, nothing learned. */
const undecided: Decision = { value: undefined, holding: [], failing: [] };

/** What checking one body decided of the code that runs in it. */
export class FlowDecisions implements DecisionRecord {
  readonly #decisions: BodyRecords['decisions'];

  constructor(decisions: BodyRecords['decisions']) {
    this.#decisions = decisions;
  }

  decide(node: DecidedNode, value: boolean): void {
    this.#record(node, { value });
  }

  test(node: DecidedNode, routes: TestRoutes): void {
    this.#record(node, routes);
  }

  testAs(node: Expression, tested: Expression, negated: boolean): void {
    const routes = this.#decisions.get(tested);
    if (routes !== undefined) {
      const { holding, failing } = routes;
      this.test(node, negated ? { holding: failing, failing: holding } : { holding, failing });
    }
  }

  /**
   * `node` joining `sides` by `and` (`all`) or `or`. A route runs only where all its types hold values,
   * so only the route every side takes is known (`and`'s holding, `or`'s failing); the other records
   * none, so may always run: `and` is never decided true, nor `or` false.
   */
  testJoined(node: Expression, sides: readonly Expression[], all: boolean): void {
    const learned = (side: Expression) => this.#decisions.get(side) ?? undecided;
    const types = sides.flatMap((side) => (all ? learned(side).holding : learned(side).failing));
    this.test(node, all ? { holding: types, failing: [] } : { holding: [], failing: types });
  }

  decisionOf(node: DecidedNode): Decision | undefined {
    return this.#decisions.get(node);
  }

  /** Records `part` of what is decided of `node`, keeping what was recorded of it before. */
  #record(node: DecidedNode, part: Partial<Decision>): void {
    this.#decisions.set(node, { ...undecided, ...this.#decisions.get(node), ...part });
  }
}
