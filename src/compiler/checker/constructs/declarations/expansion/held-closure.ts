/**
 * The closure the rule of what an `any` holds reads (held-members.ts): one growing set of code
 * run, for a module's check and for a run alike, so what one judges the other does.
 *
 * It grows over instances beside code. A value put into an `any` carries witnesses, each an
 * instance of its function once its type arguments are known, and an instance decides values its
 * function's code left it (../noted-checks/left-conversions.ts) and takes annotations
 * (../noted-checks/instance-chains.ts): each is put into its `any` where the value carrying the
 * instance is. A conversion a read out of an `any` finds carries instances too, which no call
 * writes and no instantiation's own check follows, so the chain they start is ended here, by the
 * edges its steps make (`InstanceChains.edgesOf`): one growing is never followed, and is an
 * endless instantiation (5111) where the conversion found is reported, if a value no code writes
 * is on it. A chain of values code writes is a cycle of the expansion graph (functions.ts), which
 * reports it at the call growing it.
 */

import type { ModuleId } from '../../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { callsPutIn } from '../../../rules/reach/carried-witnesses.ts';
import type { CheckedBody } from '../../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../../surface/calls/call-walks.ts';
import type { RunCode } from '../../../surface/calls/expansion-run.ts';
import type { SitedConversion } from '../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { type InstanceChains, instanceKey } from '../noted-checks/instance-chains.ts';
import type { Written } from '../noted-checks/left-conversions.ts';
import { type ArgumentEdge, growingAmong, isGeneric } from './edges.ts';
import type { RunConversion } from './run-code.ts';

/** What the code of a program gives this rule, apart from what it finds (run-code.ts). */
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
  /**
   * The conversion found that led to it, by its `foundId`: an instance one carries decided it.
   */
  readonly via: string | undefined;
}

/** A conversion found: a type an `any` holds, put into the `any` a read takes it out into. */
export interface Found extends MadeConversion {
  /** Its type and the `any` type, keyed: what tells one found from another. */
  readonly key: string;
  /** The values of the type put into an `any` as written, which the moves led on from. */
  readonly puts: ReadonlySet<MadeConversion>;
  /** The function whose instantiations the chain it starts never ends, where it has no end. */
  readonly endless?: FunctionDeclaration;
}

/** The calls the witnesses `found` carries make, at its site. */
export function carriedBy(
  checker: Pick<CheckerContext, 'traitObjects'>,
  { site, conversion }: SitedConversion,
): readonly ReachedCall[] {
  return (callsPutIn(checker, conversion) ?? []).map((call) => ({ site, call }));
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
  readonly #foundAmong: (made: readonly MadeConversion[]) => readonly Found[];
  /** How many of `made` had the instances they carry followed. */
  #followed = 0;
  /** Each instance followed, with the value carrying it. */
  readonly #instances = new Set<string>();
  /** The edges of the steps followed: never those of a step closing a growing cycle. */
  readonly #edges: ArgumentEdge[] = [];
  /** The function a conversion found never ends instantiating, by the conversion's `foundId`. */
  readonly #endless = new Map<string, FunctionDeclaration>();

  /** `foundAmong` gives the conversions some made find (held-members.ts). */
  constructor(
    checker: CheckerContext,
    code: CodeRun,
    chains: InstanceChains,
    foundAmong: (made: readonly MadeConversion[]) => readonly Found[],
  ) {
    this.#checker = checker;
    this.#code = code;
    this.#chains = chains;
    this.#foundAmong = foundAmong;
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
          this.made.push(
            ...this.#code.conversions(code).map((each) => ({ ...each, code, via: undefined })),
          );
          pending.push(...this.#code.run(code));
        }
      }
      pending = this.#decided().filter((code) => !this.run.has(code));
    }
    return added;
  }

  /**
   * Finds what the conversions made find, and adds what the instances they and those found carry
   * decide, until none decides more; the code those instances run.
   */
  #decided(): readonly RunCode[] {
    const run: RunCode[] = [];
    for (let grew = true; grew; ) {
      const found = this.#foundAmong(this.made);
      const { length } = this.made;
      for (; this.#followed < this.made.length; this.#followed += 1) {
        const made = this.made[this.#followed];
        if (made !== undefined) {
          const members = made.written === undefined ? [] : [made.written];
          run.push(...this.#follow(made, { members, found: made.via }));
        }
      }
      for (const each of found) {
        const puts = [...each.puts];
        const carrier = {
          ...each,
          isUnwritten: each.isUnwritten || puts.some((put) => put.isUnwritten),
        };
        const members = puts.flatMap((put) => put.written ?? []);
        run.push(...this.#follow(carrier, { members, found: foundId(this.#checker, each) }));
      }
      grew = this.made.length > length;
      this.found = found.map((each) => {
        const endless = this.#endless.get(foundId(this.#checker, each));
        return endless === undefined ? each : { ...each, endless };
      });
    }
    return [
      ...run,
      ...this.found.flatMap((each) => this.#code.runBy(carriedBy(this.#checker, each))),
    ];
  }

  /**
   * Adds what each instance `carrier` carries decides, where the value is, `members` its type as
   * written wherever it was put in; the code the instances run. An instance closing a growing
   * cycle is never followed, and makes the conversion `found` that led to it endless (the banner).
   */
  #follow(
    carrier: MadeConversion,
    {
      members,
      found,
    }: { readonly members: readonly Written[]; readonly found: string | undefined },
  ): readonly RunCode[] {
    const { typeKeys } = this.#checker;
    const { site, code } = carrier;
    const at = `${typeKeys.identityOf(site)} ${typeKeys.identityOf(code)}`;
    return this.#chains.carriedBy(carrier.conversion).flatMap((carried) => {
      const { call } = carried;
      const key = `${instanceKey(typeKeys, call)} ${at}`;
      if (
        !(isGeneric(call.function) && call.typeArguments.every(isKnown)) ||
        this.#instances.has(key)
      ) {
        return [];
      }
      this.#instances.add(key);
      const edges = this.#chains.edgesOf(carried, carrier.written, members);
      if (edges.length > 0 && growingAmong([...this.#edges, ...edges]).growing.length > 0) {
        if (found !== undefined && carrier.isUnwritten) {
          this.#endless.set(found, call.function);
        }
        return [];
      }
      this.#edges.push(...edges);
      this.made.push(
        ...this.#chains.decidedBy(call).map((decided) => ({
          site,
          code,
          ...decided,
          isUnwritten: decided.isUnwritten || carrier.isUnwritten,
          via: found,
        })),
      );
      return this.#code.runBy([{ site, call }]);
    });
  }
}

/** What tells a conversion found at one site from every other. */
function foundId({ typeKeys }: Pick<CheckerContext, 'typeKeys'>, { key, site }: Found): string {
  return `${key} ${typeKeys.identityOf(site)}`;
}
