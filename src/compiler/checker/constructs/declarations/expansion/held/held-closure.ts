/**
 * The closure the rule of what an `any` holds reads (held-members.ts): one growing set of code
 * run, for a module's check and for a run alike, so what one judges the other does.
 *
 * It grows over instances beside code. A value put into an `any` carries witnesses, each an
 * instance of its function once its type arguments are known, and an instance decides values its
 * function's code left it (chains/left-conversions.ts) and takes annotations
 * (chains/instance-chains.ts): each is put into its `any` where the value carrying
 * the instance is. A conversion a read out of an `any` finds carries instances too, which no call
 * writes and no instantiation's own check follows.
 *
 * Every chain is advanced by the one step every walk takes (`InstanceChains.walk`), on the
 * chain's own edges and budget, which each conversion made carries with it: a step ending its
 * chain is never followed, and each chain ended has one reporter (`#end`).
 */

import type { ModuleId } from '../../../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { carriedBy } from '../../../../rules/reach/carried-witnesses.ts';
import type { CheckedBody } from '../../../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../../../surface/calls/call-walks.ts';
import type { RunCode } from '../../../../surface/calls/expansion-run.ts';
import type { FunctionCall } from '../../../../surface/calls/resolved-call.ts';
import { ChainBudget, type ChainEnd } from '../chains/chain-budget.ts';
import { ChainEdges } from '../chains/chain-edges.ts';
import { type InstanceChains, instanceKey, type Link } from '../chains/instance-chains.ts';
import type { RunConversion } from '../run-code.ts';

/** What the code of a program gives this rule, apart from what it finds (../run-code.ts). */
export interface CodeRun {
  /** The code a module runs: its functions and its constants. */
  readonly own: (module: ModuleId) => readonly RunCode[];
  readonly bodies: (code: RunCode) => readonly CheckedBody[];
  /** The values `code` puts into an `any` as written, a generic callee's left to it among them. */
  readonly conversions: (code: RunCode) => readonly RunConversion[];
  /** The calls `code` reaches as written, those of the witnesses its conversions carry among them. */
  readonly calls: (code: RunCode) => readonly ReachedCall[];
  /** The functions `calls` run. */
  readonly runBy: (calls: readonly ReachedCall[]) => readonly RunCode[];
  /** The code `code` runs as written, the constants it reads among it. */
  readonly run: (code: RunCode) => readonly RunCode[];
}

/** A conversion a module's code makes, in the code and at the site making it. */
export interface MadeConversion extends RunConversion {
  readonly code: RunCode;
  /** The edges of the chain of instances that led to it (`Link.edges`); none for one code wrote. */
  readonly edges: ChainEdges;
  /** What that chain may still visit (`Link.budget`): its own, for one code wrote. */
  readonly budget: ChainBudget;
  /** What put in the value its chain starts from (`DecidedConversion.by`): its own, for one code wrote. */
  readonly startedBy: RunConversion['by'];
  /** Whether a value no code writes is on that chain, itself among them. */
  readonly isUnwritten: boolean;
  /** The conversion found on that chain, by its `foundId`: an instance one carries decided it. */
  readonly via: string | undefined;
}

/** A conversion found: a type an `any` holds, put into the `any` a read takes it out into. */
export interface Found extends MadeConversion {
  /** Its type and the `any` type, keyed: what tells one found from another. */
  readonly key: string;
  /** The values of the type put into an `any` as written, which the moves led on from. */
  readonly puts: ReadonlySet<MadeConversion>;
  /** How the chain it starts ends, where that chain isn't followed to its end. */
  readonly end?: Ended;
}

/** How a chain not followed to its end ends, and the function it was instantiating there. */
export interface Ended {
  readonly kind: ChainEnd;
  readonly function: FunctionDeclaration;
}

/** A chain past its budget that no conversion found is on, where the value starting it is. */
export interface Overrun extends Pick<MadeConversion, 'site' | 'code'> {
  readonly end: Ended;
}

/** The types an `any` holds among the conversions made, and what they find (held-types.ts). */
export interface Finder {
  /** Takes conversions not taken before. */
  readonly add: (made: readonly MadeConversion[]) => void;
  readonly found: () => readonly Found[];
}

/**
 * The code some code runs, growing as code is added, with the conversions it makes and those
 * they find: the witnesses a conversion carries run too, so what they reach and decide is read in
 * turn, until none is found (the banner).
 */
export class HeldClosure {
  readonly run = new Set<RunCode>();
  readonly made: MadeConversion[] = [];
  found: readonly Found[] = [];
  /** The chains past their budget that this closure alone reports (`#end`). */
  readonly overrun: Overrun[] = [];
  readonly #checker: CheckerContext;
  readonly #code: CodeRun;
  readonly #stepsFrom: ReturnType<InstanceChains['walk']>;
  readonly #finder: Finder;
  /** Each conversion made, by its place and its types. */
  readonly #places = new Set<string>();
  /** How many of `made` the finder took and had the instances they carry followed. */
  #taken = 0;
  /** The values put in that each conversion found was followed for, by its `foundId`. */
  readonly #foundFollowed = new Map<string, Set<MadeConversion>>();
  /**
   * Each instance followed, with the place of the value carrying it: what it decides is put in
   * there once. A chain reaching it there again adds nothing, and one that grows makes instances
   * never seen.
   */
  readonly #instances = new Set<string>();
  /** The chains past their budget, each by its budget. */
  readonly #overBudget = new WeakSet<ChainBudget>();
  /** How the chain a conversion found is on ends, by the conversion's `foundId`. */
  readonly #ends = new Map<string, Ended>();

  constructor(checker: CheckerContext, code: CodeRun, chains: InstanceChains, finder: Finder) {
    this.#checker = checker;
    this.#code = code;
    this.#stepsFrom = chains.walk();
    this.#finder = finder;
  }

  /** Adds `codes` and all they run; the code that wasn't run before. */
  add(codes: Iterable<RunCode>): readonly RunCode[] {
    const added: RunCode[] = [];
    for (let pending = [...codes]; pending.length > 0; ) {
      for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        if (!this.run.has(next)) {
          const code = next;
          this.run.add(code);
          added.push(code);
          this.#make(
            this.#code.conversions(code).map((each) => ({
              ...each,
              code,
              edges: ChainEdges.none,
              budget: new ChainBudget(),
              startedBy: each.by,
              isUnwritten: each.by !== 'code',
              via: undefined,
            })),
          );
          pending.push(...this.#code.run(code));
        }
      }
      pending = this.#decided().filter((code) => !this.run.has(code));
    }
    return added;
  }

  /**
   * Adds `made` to the conversions made, each once for its place and its types: what a function
   * leaves holds what the witnesses its values carry leave too (chains/left-conversions.ts),
   * so the instances along a chain decide the same value again and again.
   */
  #make(made: readonly MadeConversion[]): void {
    const { typeKeys } = this.#checker;
    for (const each of made) {
      const { site, code, conversion } = each;
      const key = [
        typeKeys.identityOf(site),
        typeKeys.identityOf(code),
        typeKeys.typeKey(conversion.member),
        typeKeys.typeKey(conversion.to),
      ].join(' ');
      if (!this.#places.has(key)) {
        this.#places.add(key);
        this.made.push(each);
      }
    }
  }

  /**
   * Finds what the conversions made since the last time find, and adds what the instances they
   * and those found carry decide, until none decides more; the code those instances run.
   */
  #decided(): readonly RunCode[] {
    const run: RunCode[] = [];
    while (this.#taken < this.made.length) {
      const fresh = this.made.slice(this.#taken);
      this.#taken = this.made.length;
      this.#finder.add(fresh);
      for (const made of fresh) {
        const members = made.written === undefined ? [] : [made.written];
        run.push(...this.#follow(made, { ...made, asking: made.written, members }));
      }
      for (const found of this.#finder.found()) {
        run.push(...this.#followFound(found));
      }
    }
    this.found = this.#finder.found().map((each) => {
      const end = this.#ends.get(foundId(this.#checker, each));
      return end === undefined ? each : { ...each, end };
    });
    return run;
  }

  /**
   * Follows `found` once for each value put in that led to it, as the next link of that value's
   * chain: its edges, and its type as written there. The code the instances followed run, and,
   * the first time, the code the witnesses `found` carries run.
   */
  #followFound(found: Found): readonly RunCode[] {
    const id = foundId(this.#checker, found);
    const followed = this.#foundFollowed.get(id);
    const puts = followed ?? new Set<MadeConversion>();
    this.#foundFollowed.set(id, puts);
    const first = followed === undefined ? this.#code.runBy(carriedBy(this.#checker, found)) : [];
    return [
      ...first,
      ...[...found.puts]
        .filter((put) => !puts.has(put) && puts.add(put) !== undefined)
        .flatMap((put) =>
          this.#follow(
            { ...found, isUnwritten: found.isUnwritten || put.isUnwritten, via: id },
            {
              conversion: found.conversion,
              asking: found.written,
              members: put.written === undefined ? [] : [put.written],
              edges: found.edges.joined(put.edges.all),
              budget: put.budget,
            },
          ),
        ),
    ];
  }

  /**
   * Adds what each instance `carrier` carries decides, where the value is, as one step of its
   * chain `link` (`InstanceChains.walk`); the code the instances run. A step ending the chain
   * is never followed, and whoever knows the chain reports it (`#end`).
   */
  #follow(carrier: MadeConversion, link: Link): readonly RunCode[] {
    const { typeKeys } = this.#checker;
    const { site, code, via } = carrier;
    const at = `${typeKeys.identityOf(site)} ${typeKeys.identityOf(code)}`;
    const isNew = (call: FunctionCall) => {
      const key = `${instanceKey(typeKeys, call)} ${at}`;
      return !this.#instances.has(key) && this.#instances.add(key) !== undefined;
    };
    return this.#stepsFrom(link, isNew).flatMap(({ call, edges, end, decided }) => {
      if (end !== undefined) {
        this.#end(carrier, link.budget, { kind: end, function: call.function });
      }
      this.#make(
        decided.map((each) => ({
          site,
          code,
          ...each,
          edges,
          budget: link.budget,
          startedBy: carrier.startedBy,
          isUnwritten: carrier.isUnwritten || each.by !== 'code',
          via,
        })),
      );
      return end === undefined ? this.#code.runBy([{ site, call }]) : [];
    });
  }

  /**
   * Keeps how the chain through `carrier` ends, where that is this closure's to report (the
   * banner). Every other chain ended has another reporter, which sees all of it:
   *
   * - an endless one a conversion found is on, of values code writes alone: the expansion graph,
   *   whose edges those values and the conversions found among them are (../functions.ts);
   * - no conversion found on it, started by a value no code writes: the check of the
   *   instantiation deciding that value, which walks the same steps on a budget of its own
   *   (`InstanceChains.followed`);
   * - no conversion found on it, endless: that check where a value no code writes is on it, the
   *   expansion graph where none is.
   */
  #end(carrier: MadeConversion, budget: ChainBudget, ended: Ended): void {
    const { site, code, via } = carrier;
    if (ended.kind === 'overrun') {
      // Told once for its chain, by whoever tells it: every step after its budget is past it.
      if (this.#overBudget.has(budget)) {
        return;
      }
      this.#overBudget.add(budget);
    }
    if (via !== undefined) {
      if (ended.kind === 'overrun' || carrier.isUnwritten) {
        this.#ends.set(via, this.#ends.get(via) ?? ended);
      }
    } else if (ended.kind === 'overrun' && carrier.startedBy === 'code') {
      this.overrun.push({ site, code, end: ended });
    }
  }
}

/** What tells a conversion found at one site from every other. */
function foundId({ typeKeys }: Pick<CheckerContext, 'typeKeys'>, { key, site }: Found): string {
  return `${key} ${typeKeys.identityOf(site)}`;
}
