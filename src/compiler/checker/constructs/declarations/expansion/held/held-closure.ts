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
 * Every chain is advanced by the one step every walk takes (`InstanceChains.steps`), and none
 * is followed past a budget: its instance's own, or its place's (`#follow`).
 */

import { memo } from '../../../../../../foundation/structures/memo/index.ts';
import type { ModuleId } from '../../../../../program/module-ids.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { carriedBy } from '../../../../rules/reach/carried-witnesses.ts';
import type { CheckedBody } from '../../../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../../../surface/calls/call-walks.ts';
import type { RunCode } from '../../../../surface/calls/expansion-run.ts';
import type { FunctionCall } from '../../../../surface/calls/resolved-call.ts';
import { ChainVisits } from '../chains/chain-budget.ts';
import type { InstanceChains } from '../chains/instance-chains.ts';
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
}

/** A conversion found: a type an `any` holds, put into the `any` a read takes it out into. */
export interface Found extends MadeConversion {
  /** Its type and the `any` type, keyed: what tells one found from another. */
  readonly key: string;
  /** The values of the type put into an `any` as written, which the moves led on from. */
  readonly puts: ReadonlySet<MadeConversion>;
  /** Whether a chain past the budget of the place it lands at came in by it (`#entersPast`). */
  readonly isPast?: true;
}

/** A place a value is at: a site in some code. */
export type Place = Pick<MadeConversion, 'site' | 'code'>;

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
  readonly #checker: CheckerContext;
  readonly #code: CodeRun;
  readonly #chains: InstanceChains;
  readonly #finder: Finder;
  /** Each conversion made, by its place and its types. */
  readonly #places = new Set<string>();
  /** How many of `made` the finder took and had the instances they carry followed. */
  #taken = 0;
  /** The conversions found whose instances were followed, each by its `foundId`. */
  readonly #foundFollowed = new Set<string>();
  /**
   * The instances followed at each place a value is, and what may still be: what an instance
   * decides is put in there once, so a chain reaching it there again adds nothing.
   */
  readonly #visits = new Map<string, ChainVisits>();
  /** The places past their budget, each by its key. */
  readonly #pastPlaces = new Map<string, Place>();

  constructor(checker: CheckerContext, code: CodeRun, chains: InstanceChains, finder: Finder) {
    this.#checker = checker;
    this.#code = code;
    this.#chains = chains;
    this.#finder = finder;
  }

  /** The places past their budget that no conversion found enters (`#entersPast`). */
  get past(): readonly Place[] {
    const entered = new Set(
      this.#finder
        .found()
        .flatMap((each) => (this.#entersPast(each) ? [this.#placeKey(each)] : [])),
    );
    return [...this.#pastPlaces].flatMap(([key, place]) => (entered.has(key) ? [] : [place]));
  }

  /**
   * Whether `found` lands at a place past its budget with a value put in elsewhere: where a
   * chain going on through that place came in, so where the place is reported. One led to only
   * by values the place's own instances decided is further along the same chain.
   */
  #entersPast(found: Found): boolean {
    const at = this.#placeKey(found);
    return this.#pastPlaces.has(at) && [...found.puts].some((put) => this.#placeKey(put) !== at);
  }

  #placeKey({ site, code }: Place): string {
    const { typeKeys } = this.#checker;
    return `${typeKeys.identityOf(site)} ${typeKeys.identityOf(code)}`;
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
          this.#make(this.#code.conversions(code).map((each) => ({ ...each, code })));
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
        run.push(...this.#follow(made));
      }
      for (const found of this.#finder.found()) {
        run.push(...this.#followFound(found));
      }
    }
    this.found = this.#finder
      .found()
      .map((each) => (this.#entersPast(each) ? { ...each, isPast: true } : each));
    return run;
  }

  /**
   * Follows `found` once: the code the instances it carries run, and the code its witnesses run.
   */
  #followFound(found: Found): readonly RunCode[] {
    const id = foundId(this.#checker, found);
    if (this.#foundFollowed.has(id)) {
      return [];
    }
    this.#foundFollowed.add(id);
    return [...this.#code.runBy(carriedBy(this.#checker, found)), ...this.#follow(found)];
  }

  /**
   * Adds what each instance `carrier` carries decides, where the value is, as one step of its
   * chain (`InstanceChains.steps`); the code the instances run.
   *
   * - An instance whose own walk is past its budget is never followed, nor counted: the check
   *   every instance has reports it (`InstanceChains.followed`).
   * - A place has a budget too, for what no one instance's walk sees: a chain going on through
   *   the conversions found, each landing where its read is. Past it, the place is reported:
   *   as the conversions found there are (`Found.isPast`), or itself where none is (`past`).
   */
  #follow(carrier: MadeConversion): readonly RunCode[] {
    const { site, code, conversion } = carrier;
    const at = this.#placeKey(carrier);
    const visits = memo(this.#visits, at, () => new ChainVisits());
    const follows = (call: FunctionCall) => !this.#chains.followed(call).isPast;
    return this.#chains.steps(conversion, visits, follows).flatMap(({ call, isPast, decided }) => {
      if (isPast) {
        memo(this.#pastPlaces, at, () => ({ site, code }));
        return [];
      }
      this.#make(decided.map((each) => ({ site, code, ...each })));
      return this.#code.runBy([{ site, call }]);
    });
  }
}

/** What tells a conversion found at one site from every other. */
function foundId({ typeKeys }: Pick<CheckerContext, 'typeKeys'>, { key, site }: Found): string {
  return `${key} ${typeKeys.identityOf(site)}`;
}
