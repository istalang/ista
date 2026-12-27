/**
 * The program-wide rules a module's check runs (module-checks.ts), built once over the
 * checker: the expansion of functions, which the checker asks too (`expansionRun`), the noted
 * checks, and the rules reading the lifetimes analysis (lends, parameter words, mocks, copies),
 * which all share its one `Lifetimes`.
 *
 * The noted checks and the expansion share one `InstanceChains`, what an instantiation decides
 * and carries with no call written: each judges those instances its own way, over one answer.
 */

import { InstanceChains } from '../../constructs/declarations/expansion/chains/instance-chains.ts';
import type { ClosedCalls } from '../../constructs/declarations/expansion/closed-over-calls.ts';
import { Expansion } from '../../constructs/declarations/expansion/functions.ts';
import type { ModuleRules } from '../../constructs/declarations/module-checks.ts';
import { NotedChecks } from '../../constructs/declarations/noted-checks/index.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { Copies } from '../../rules/copies/copies.ts';
import { Lends } from '../../rules/lends/lends.ts';
import type { Lifetimes } from '../../rules/lifetimes/lifetimes.ts';
import { MockFits } from '../../rules/testing/mock-fits.ts';
import { Words } from '../../rules/words/words.ts';

/** The rules of `checker`'s module checks, over its `lifetimes` and its `closed` sets. */
export function moduleRulesOf(
  checker: CheckerContext,
  lifetimes: Lifetimes,
  closed: ClosedCalls,
): ModuleRules {
  const chains = new InstanceChains(checker, closed);
  const notedChecks = new NotedChecks(checker, chains);
  return {
    expansion: new Expansion(checker, chains),
    notedChecks,
    lifetimes,
    lends: new Lends(checker, lifetimes),
    words: new Words(checker, lifetimes),
    mockFits: new MockFits(checker, lifetimes),
    copies: new Copies(checker, lifetimes),
  };
}
