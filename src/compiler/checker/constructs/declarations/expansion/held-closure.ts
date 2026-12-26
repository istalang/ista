/**
 * The closure the rule of what an `any` holds reads (held-members.ts): one growing set of code
 * run, for a module's check and for a run alike, so what one judges the other does.
 */

import type { ModuleId } from '../../../../program/module-ids.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { callsPutIn } from '../../../rules/reach/carried-witnesses.ts';
import type { CheckedBody } from '../../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../../surface/calls/call-walks.ts';
import type { RunCode } from '../../../surface/calls/expansion-run.ts';
import type { SitedConversion } from '../../../types/fitting/any-conversions.ts';

/** What the code of a program gives this rule, apart from what it finds (run-code.ts). */
export interface CodeRun {
  /** The code a module runs: its functions and its constants. */
  readonly own: (module: ModuleId) => readonly RunCode[];
  readonly bodies: (code: RunCode) => readonly CheckedBody[];
  /** The values `code` puts into an `any` as written, a generic callee's left to it among them. */
  readonly conversions: (code: RunCode) => readonly SitedConversion[];
  /** The calls `code` reaches as written, those of the witnesses its conversions carry among them. */
  readonly calls: (code: RunCode) => readonly ReachedCall[];
  /** The functions `calls` run. */
  readonly runBy: (calls: readonly ReachedCall[]) => readonly RunCode[];
  /** The code `code` runs as written, the constants it reads among it. */
  readonly run: (code: RunCode) => readonly RunCode[];
}

/** A conversion a module's code makes, in the code and at the site making it. */
export interface MadeConversion extends SitedConversion {
  readonly code: RunCode;
}

/** A conversion found: a type an `any` holds, put into the `any` a read takes it out into. */
export interface Found extends MadeConversion {
  /** Its type and the `any` type, keyed: what tells one found from another. */
  readonly key: string;
  /** The `any` types, keyed, the type was put into as written, which the moves led it on from. */
  readonly putInto: ReadonlySet<string>;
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
 * they find: the witnesses a conversion found carries run too, so what they reach is
 * read in turn, until none is found.
 */
export class HeldClosure {
  readonly run = new Set<RunCode>();
  readonly made: MadeConversion[] = [];
  found: readonly Found[] = [];
  readonly #checker: CheckerContext;
  readonly #code: CodeRun;
  readonly #foundAmong: (made: readonly MadeConversion[]) => readonly Found[];

  /** `foundAmong` gives the conversions some made find (held-members.ts). */
  constructor(
    checker: CheckerContext,
    code: CodeRun,
    foundAmong: (made: readonly MadeConversion[]) => readonly Found[],
  ) {
    this.#checker = checker;
    this.#code = code;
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
          this.made.push(...this.#code.conversions(code).map((each) => ({ ...each, code })));
          pending.push(...this.#code.run(code));
        }
      }
      this.found = this.#foundAmong(this.made);
      pending = this.found
        .flatMap((each) => this.#code.runBy(carriedBy(this.#checker, each)))
        .filter((code) => !this.run.has(code));
    }
    return added;
  }
}
