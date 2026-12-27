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
 * - **One step, whoever walks.** A chain is advanced and ended in one place (`walk`): the
 *   instances a value carries, the edges each makes, whether those close a growing cycle, what
 *   the chain may still visit, and what the instance decides. The check of one instantiation walks
 *   it over what the instances decide (`followed`); the closure of what an `any` holds
 *   (../held/held-closure.ts) walks it too, giving between two steps what only it knows: the
 *   conversions a read out of an `any` finds.
 * - **A chain's edges are its own** (`Link.edges`): each value carries those of the steps that
 *   led to it. Pooled over a program, two chains that never meet would close a cycle neither
 *   makes, and one's answer would depend on what else the program runs.
 * - **An endless chain ends at a cycle over declarations**, as the expansion rule finds one
 *   (../edges.ts, step-edges.ts): a cycle of its edges holding an expanding one.
 * - **The edges are learned from the instances the chain visits.** Whether an annotation converts
 *   into the `any` asked for is decided only at an instantiation: `Box<Grow<Array<S>>>` into
 *   `any(Counts)` is refused with `S` open where `counts` asks `S: Describe`, and holds for `Int`.
 *   So conformance is asked of each instance, the ordinary way, and the chain is followed only
 *   until its declarations close a growing cycle: at the first step for the one above.
 * - **It ends:** a chain of distinct instances without end grows an argument, through edges that
 *   close a cycle among the finitely many declarations, one of them expanding.
 * - **A chain that ends has a budget** (chain-budget.ts), asked once a step is known not to
 *   close a growing cycle: an endless chain is one however much of its budget is left.
 *
 * Rejected: edges asked with the declaration's parameters open, as a function's calls give them.
 * Conformance refuses there what an instance meets (above), and the chain it then misses never
 * ends.
 */

import { memo } from '../../../../../../foundation/structures/memo/index.ts';
import { typeParametersOf } from '../../../../../syntax/declarations/binders.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { witnessCallsPutIn } from '../../../../rules/reach/carried-witnesses.ts';
import type { FunctionCall } from '../../../../surface/calls/resolved-call.ts';
import {
  annotationsTaken,
  writtenReaders,
} from '../../../../surface/declared/annotations/annotation-answers.ts';
import { type Conversion, conversionsOf } from '../../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../../types/parts/knowing.ts';
import type { OpenKey } from '../../../../types/type/index.ts';
import { growingAmong, isGeneric } from '../edges.ts';
import { ChainBudget, type ChainEnd, chainBudget, instanceCost } from './chain-budget.ts';
import { ChainEdges } from './chain-edges.ts';
import { DecidedReads } from './decided-reads.ts';
import { type DecidedConversion, type Instance, LeftConversions } from './left-conversions.ts';
import { type CarriedCall, StepEdges, type Stepped } from './step-edges.ts';

/** A value put into an `any` as a chain of instances reaches it. */
export interface Link extends Stepped {
  readonly conversion: Conversion;
  /** The edges of the steps that led to it: its chain's alone, never another's. */
  readonly edges: ChainEdges;
  /** Its chain's, the one every value on it shares. */
  readonly budget: ChainBudget;
}

/** One step of a chain: an instance a link's value carries, and what it decides. */
export interface Step {
  readonly call: FunctionCall;
  /** The chain's edges, this step's among them. */
  readonly edges: ChainEdges;
  /** How the chain ends at this step, where it isn't followed past it. */
  readonly end: ChainEnd | undefined;
  /** What the instance decides is put into an `any`; nothing where the chain ends here. */
  readonly decided: readonly DecidedConversion[];
}

export class InstanceChains {
  readonly #checker: CheckerContext;
  readonly #left: LeftConversions;
  readonly #edges: StepEdges;
  /** The reads each function reaches, and what an instantiation decides of them. */
  readonly reads: DecidedReads;

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.#left = new LeftConversions(checker);
    this.reads = new DecidedReads(checker);
    this.#edges = new StepEdges(checker, this.reads.of);
  }

  /**
   * Every value `call` decides is put into an `any` (§8.3): what its function left it, and each
   * annotation a read it decides takes, into the type asked for.
   */
  decidedBy(call: Instance): readonly DecidedConversion[] {
    return [...this.#left.decidedBy(call), ...this.#taken(call)];
  }

  /** The calls the witnesses `conversion` puts into its `any` make. */
  carriedBy(conversion: Conversion): readonly CarriedCall[] {
    return (witnessCallsPutIn(this.#checker, conversion) ?? []).flatMap(({ witness, calls }) =>
      calls.map((call) => ({ call, isWitness: call === witness })),
    );
  }

  /**
   * One walk's step (the banner), `stepsFrom`: the steps from a link, one for each instance its
   * value carries that `isNew` takes, with what the instance decides, unless the chain ends
   * there: the step closes a growing cycle of the chain's own edges, or the chain's budget is
   * spent. The one place a chain is advanced and ended, whoever walks it. What an instance decides
   * and a conversion carries is kept for the walk: one over what an `any` holds asks both again
   * wherever a value carries the instance.
   */
  walk(): (link: Link, isNew: (call: FunctionCall) => boolean) => readonly Step[] {
    const { typeKeys } = this.#checker;
    const decided = new Map<string, readonly DecidedConversion[]>();
    const carried = new Map<string, readonly CarriedCall[]>();
    const carriedBy = (conversion: Conversion) =>
      memo(
        carried,
        `${typeKeys.typeKey(conversion.member)} ${typeKeys.typeKey(conversion.to)}`,
        () => this.carriedBy(conversion),
      );
    return (link, isNew) =>
      carriedBy(link.conversion).flatMap((each) => {
        const { call } = each;
        if (!(isGeneric(call.function) && call.typeArguments.every(isKnown))) {
          return [];
        }
        const cost = instanceCost(call.typeArguments);
        // One past a whole budget is never asked: its key is as long as the instance is large.
        if (cost <= chainBudget && !isNew(call)) {
          return [];
        }
        const edges = link.edges.joined(this.#edges.of(each, link));
        // Asked of the set itself, never of what the step added: a link joining two histories
        // (a value's and the read's that found it) may grow though neither did.
        const grows = growingAmong(edges.all).growing.length > 0;
        // An endless chain is told first: it is one however much of its budget is left.
        const end = grows ? 'endless' : link.budget.spent(cost);
        const decides = () =>
          memo(decided, instanceKey(typeKeys, call), () => this.decidedBy(call));
        return [{ call, edges, end, decided: end === undefined ? decides() : [] }];
      });
  }

  /**
   * The calls the values `call` decides with no code writing them carry into an `any`, none where
   * the chain of instances they start isn't followed to its end (the banner), which is asked
   * before following one; and how it ends then, where that is this walk's to report: past its
   * budget, or without end for a chain an annotation is on. An endless one of values code leaves
   * alone is a cycle of the expansion graph (../functions.ts), reported at the call growing it.
   */
  followed(call: Instance): {
    readonly carried: readonly FunctionCall[];
    readonly end: ChainEnd | undefined;
  } {
    const { typeKeys } = this.#checker;
    const first = this.decidedBy(call).filter(({ by }) => by !== 'code');
    const visited = new Set<string>();
    const isNew = (carried: FunctionCall) => {
      const key = instanceKey(typeKeys, carried);
      return !visited.has(key) && visited.add(key) !== undefined;
    };
    const linked = (
      decided: DecidedConversion,
      from: Pick<Link, 'edges' | 'budget'>,
      isTaken: boolean,
    ) => ({
      ...linkOf(decided, from.edges, from.budget),
      isTaken: isTaken || decided.by === 'annotation',
    });
    // Each value the call decides starts a chain of its own.
    const pending = first.map((each) =>
      linked(each, { edges: ChainEdges.none, budget: new ChainBudget() }, false),
    );
    const stepsFrom = this.walk();
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const { isTaken } = next;
      for (const step of stepsFrom(next, isNew)) {
        if (step.end !== undefined) {
          return { carried: [], end: step.end === 'endless' && !isTaken ? undefined : step.end };
        }
        const from = { edges: step.edges, budget: next.budget };
        pending.push(...step.decided.map((each) => linked(each, from, isTaken)));
      }
    }
    return {
      carried: first.flatMap(({ conversion }) =>
        this.carriedBy(conversion).map((each) => each.call),
      ),
      end: undefined,
    };
  }

  /** Each annotation the reads `reader` decides take, put into the `any` asked for. */
  #taken(reader: Instance): readonly DecidedConversion[] {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    const own = typeParametersOf(reader.function.typeParameters);
    return this.reads
      .decided(reader)
      .filter(({ decided }) => decided.read === 'every')
      .flatMap(({ open, decided }) => {
        const { subject, target, asked } = decided;
        const read =
          target.kind === 'declaration' && subject.kind === 'nominal'
            ? typeParametersOf(subject.entity.declaration.typeParameters)
            : [];
        // The type asked for names the function's type parameters, the annotation those of the
        // declaration read: never each other's.
        const names = new Set<OpenKey>([...own, ...read]);
        return annotationsTaken(readers, decided).flatMap(({ annotation, type }) => {
          const fit = checker.fitOf(type, asked);
          const conversions =
            fit === undefined ? [] : conversionsOf(checker, { from: type, into: asked, fit });
          return conversions.map((conversion) => ({
            conversion,
            written: { asked: open.asked, member: annotation.type, names },
            by: 'annotation' as const,
          }));
        });
      });
  }
}

/** `decided` as a link of the chain of `budget` whose edges so far are `edges`. */
function linkOf(
  { conversion, written }: DecidedConversion,
  edges: ChainEdges,
  budget: ChainBudget,
): Link {
  return { conversion, asking: written, members: [written], edges, budget };
}

/** What tells one instance of a function from another: the function and its type arguments. */
export function instanceKey(
  typeKeys: CheckerContext['typeKeys'],
  { function: declaration, typeArguments }: Instance,
): string {
  return [typeKeys.identityOf(declaration), ...typeArguments.map(typeKeys.typeKey)].join(' ');
}
