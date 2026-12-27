/**
 * The witnesses an instantiation instantiates with no call written, and whether following them ends
 * (§5.5, §8.1, §8.3). An instantiation decides values put into an `any` that its function left it
 * (left-conversions.ts), and a read `annotations<any(C), S, K>()` puts each annotation it takes
 * into the `any` asked for, as a value written there would be, in no body: the witnesses each
 * carries are instantiated with it (`carriedBy`). A witness may decide more in turn,
 * `counts<S>(self: Box<S>)` reading the annotations of `S`, so the instances make a chain, and one
 * whose declarations grow their own argument has no end: `@Box<Grow<Array<S>>>{1}` on `Grow<S>`
 * reads `Grow<Array<Int>>` after `Grow<Int>`, for good.
 *
 * - **A walk ends by its budget alone** (chain-budget.ts), an endless chain as one too long:
 *   both are more than a build makes, and one error says so (5146). What the calls a function
 *   writes reach is counted of the function, before any instance (../closed-over-calls.ts);
 *   what an instance's reads of annotations bring is known only of the instance, and walked.
 * - **One reporter:** the check of the instantiation whose walk passes the budget, which every
 *   instance has, where it is noted.
 * - **Walked once:** a walk that passed visited all that a walk from any instance it visited
 *   would, so those pass without one (`#passed`).
 *
 * Rejected: telling an endless chain apart by the edges its steps make over declarations, a
 * cycle of them holding an expanding one (built in P11, deleted in P16, the human's decision).
 * It gave an endless chain its own error at its first step, for three files, a record of every
 * type as written on each value decided, and a split of who reports which chain; and it refused
 * some chains that end.
 */

import { memo } from '../../../../../../foundation/structures/memo/index.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { witnessCallsPutIn } from '../../../../rules/reach/carried-witnesses.ts';
import type { FunctionCall } from '../../../../surface/calls/resolved-call.ts';
import {
  annotationsTaken,
  writtenReaders,
} from '../../../../surface/declared/annotations/annotation-answers.ts';
import { type Conversion, conversionsOf } from '../../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../../types/parts/knowing.ts';
import { isGeneric } from '../edges.ts';
import { ClosedCalls, type Instance } from '../closed-over-calls.ts';
import { ChainVisits, chainBudget, instanceCost } from './chain-budget.ts';
import { DecidedReads } from './decided-reads.ts';
import { type DecidedConversion, LeftConversions } from './left-conversions.ts';

/** One step of a chain: an instance a value carries, and what it decides. */
interface Step {
  readonly call: FunctionCall;
  /** Whether the walk is past its budget at this step, and so not followed past it. */
  readonly isPast: boolean;
  /** What the instance decides is put into an `any`; nothing where the walk ends here. */
  readonly decided: readonly DecidedConversion[];
}

/** What following an instance gave (`InstanceChains.followed`). */
export interface Followed {
  readonly carried: readonly FunctionCall[];
  /** Whether the walk from all the instance decides passed its budget. */
  readonly isPast: boolean;
}

const past: Followed = { carried: [], isPast: true };

export class InstanceChains {
  readonly #checker: CheckerContext;
  readonly #left: LeftConversions;
  /** The instances a walk that passed visited, by their keys (`followed`). */
  readonly #passed = new Set<string>();
  /** What each instance followed gave, by its key. */
  readonly #followed = new Map<string, Followed>();
  /** What an instance decides and a conversion carries, asked again at every walk meeting it. */
  readonly #decided = new Map<string, readonly DecidedConversion[]>();
  readonly #carried = new Map<string, readonly FunctionCall[]>();
  /** What each generic function holds closed over its calls, and whether they pass the budget. */
  readonly closed: ClosedCalls;
  /** The reads each function reaches, and what an instantiation decides of them. */
  readonly reads: DecidedReads;

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.closed = new ClosedCalls(checker);
    this.#left = new LeftConversions(checker, this.closed);
    this.reads = new DecidedReads(checker, this.closed);
  }

  /**
   * Every value `call` decides is put into an `any` (§8.3): what its function left it, and each
   * annotation a read it decides takes, into the type asked for.
   */
  decidedBy(call: Instance): readonly DecidedConversion[] {
    return [...this.#left.decidedBy(call), ...this.#taken(call)];
  }

  /** The calls the witnesses `conversion` puts into its `any` make. */
  carriedBy(conversion: Conversion): readonly FunctionCall[] {
    return (witnessCallsPutIn(this.#checker, conversion) ?? []).flatMap(({ calls }) => calls);
  }

  /**
   * One walk's step: the steps from a value put in, one for each instance it carries that
   * `visits` didn't hold, with what the instance decides, unless the walk's budget is spent.
   */
  #steps(conversion: Conversion, visits: ChainVisits): readonly Step[] {
    const { typeKeys } = this.#checker;
    return this.#carriedBy(conversion).flatMap((call) => {
      if (!(isGeneric(call.function) && call.typeArguments.every(isKnown))) {
        return [];
      }
      // One past a whole budget is past any walk's, and never asked: its key is as long as the
      // instance is large. So is one whose function's calls reach past it.
      const cost = instanceCost(call.typeArguments);
      if (cost > chainBudget || this.closed.isPast(call.function)) {
        return [{ call, isPast: true, decided: [] }];
      }
      const key = instanceKey(typeKeys, call);
      if (!visits.isNew(key)) {
        return [];
      }
      const isPast = visits.isPastWith(cost);
      return [{ call, isPast, decided: isPast ? [] : this.#decidedBy(key, call) }];
    });
  }

  /**
   * The calls the values `call` decides with no code writing them carry into an `any`, none where
   * the walk from all it decides passes its budget (the banner), which is asked before following
   * one, and reported by whoever checks `call`.
   */
  followed(call: Instance): Followed {
    // One past a whole budget is told before its key is spelled.
    if (instanceCost(call.typeArguments) > chainBudget) {
      return past;
    }
    const key = instanceKey(this.#checker.typeKeys, call);
    return memo(this.#followed, key, () => {
      const all = this.#decidedBy(key, call);
      if (!(this.#passed.has(key) || this.#passes(all))) {
        return past;
      }
      const carried = all
        .filter(({ by }) => by !== 'code')
        .flatMap(({ conversion }) => this.#carriedBy(conversion));
      return { carried, isPast: false };
    });
  }

  /**
   * Whether one walk from `first` stays within its budget: what any of the values reached is
   * counted once, for them all. Every instance it visited passes then, its walk being part of
   * this one.
   */
  #passes(first: readonly DecidedConversion[]): boolean {
    const visits = new ChainVisits();
    const pending = first.map(({ conversion }) => conversion);
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      for (const step of this.#steps(next, visits)) {
        if (step.isPast) {
          return false;
        }
        pending.push(...step.decided.map(({ conversion }) => conversion));
      }
    }
    for (const key of visits.seen) {
      this.#passed.add(key);
    }
    return true;
  }

  #decidedBy(key: string, call: Instance): readonly DecidedConversion[] {
    return memo(this.#decided, key, () => this.decidedBy(call));
  }

  #carriedBy(conversion: Conversion): readonly FunctionCall[] {
    const { typeKeys } = this.#checker;
    const key = `${typeKeys.typeKey(conversion.member)} ${typeKeys.typeKey(conversion.to)}`;
    return memo(this.#carried, key, () => this.carriedBy(conversion));
  }

  /** Each annotation the reads `reader` decides take, put into the `any` asked for. */
  #taken(reader: Instance): readonly DecidedConversion[] {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    return this.reads
      .decided(reader)
      .filter((decided) => decided.read === 'every')
      .flatMap((decided) =>
        annotationsTaken(readers, decided).flatMap(({ type }) => {
          const fit = checker.fitOf(type, decided.asked);
          const conversions =
            fit === undefined
              ? []
              : conversionsOf(checker, { from: type, into: decided.asked, fit });
          return conversions.map((conversion) => ({ conversion, by: 'annotation' as const }));
        }),
      );
  }
}

/** What tells one instance of a function from another: the function and its type arguments. */
export function instanceKey(
  typeKeys: CheckerContext['typeKeys'],
  { function: declaration, typeArguments }: Instance,
): string {
  return [typeKeys.identityOf(declaration), ...typeArguments.map(typeKeys.typeKey)].join(' ');
}
