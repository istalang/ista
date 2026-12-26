/**
 * What an `any` holds, where a read takes it out into another `any` (§8.3, §11.3). A type test or
 * a pattern narrows a value of `any(Named)` to `any(Goes)`, and reading it so converts every type
 * the `any` holds that `any(Goes)` may hold too: each is put into `any(Goes)` there, its witnesses
 * instantiated with no call writing them and no conversion naming the type. The code reading knows
 * only the `any`; which types it holds is known to the code putting them in, anywhere in the
 * program. Lowering knows both, having reached every conversion (lowering/values/members/
 * holdings.ts `heldVariants`); this gives the checker the same conversions, so each is judged as
 * a written one is: the noted checks of its witnesses (../noted-checks/), and the expansion graph's
 * edge to them (functions.ts).
 *
 * - **Asked as the expansion rule asks:** per module, over the code its own code runs, so a
 *   module's diagnostics never depend on a module importing it. A value put in is a conversion of
 *   a type known (`puts`); an `any` read out of another is a conversion of an `any` (`moves`); a
 *   type an `any` holds follows every chain of moves, and one moved into an `any` naming a trait
 *   the first didn't is a conversion found. The witnesses it carries run too, so the code they
 *   reach is read in turn, until nothing is found.
 * - **Reported where the value and the read are brought together, once:** at the value put in
 *   where the module's own code puts it; else at the read, where that is its own; else, each
 *   reached through a call of its own, at the call reaching the read, unless the code of one
 *   other module it runs brings them together alone, which reports it.
 * - **Asked only of a program holding such a read.** Finding what an `any` holds reads every body
 *   the module's code runs, which a check otherwise leaves alone; a read out of an `any` into
 *   another needs a pattern, so a program none of whose functions with a pattern makes one is
 *   answered without reading any other body.
 * - **A run asks it of the code it has run** (`among`), a constant's call lowered while the
 *   program is checked: it has read those bodies already, and reads no other, whose mistakes
 *   would be taken for its own.
 *
 * Rejected: judging at the read, where the types held aren't known. Rejected: every value put
 * into an `any` carrying the witnesses of every trait some read asks for, which keeps no chain but
 * refuses programs that never bring the two together.
 */

import type { EntryTable } from '../../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { NodeOf } from '../../../../syntax/tree/node.ts';
import { nodesUnder } from '../../../../syntax/tree/traversal.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { callsPutIn } from '../../../rules/reach/carried-witnesses.ts';
import type { CheckedBody } from '../../../surface/body/checked-body.ts';
import type { ReachedCall } from '../../../surface/calls/call-walks.ts';
import type { RunCode } from '../../../surface/calls/expansion-run.ts';
import {
  type Conversion,
  conversionsReadBy,
  type SitedConversion,
  witnessesPutIn,
} from '../../../types/fitting/any-conversions.ts';
import type { AnyType, Type } from '../../../types/type/index.ts';

/** What the code of a program gives this rule, apart from what it finds (run-code.ts). */
export interface CodeRun {
  /** The code a module runs: its functions and its constants. */
  readonly own: (module: ModuleId) => readonly RunCode[];
  readonly bodies: (code: RunCode) => readonly CheckedBody[];
  /** The values `code` puts into an `any` as written, a generic callee's left to it among them. */
  readonly conversions: (code: RunCode) => readonly SitedConversion[];
  /** The calls `code` reaches, those of the witnesses its conversions carry among them. */
  readonly calls: (code: RunCode) => readonly ReachedCall[];
  /** The code `code` runs, the constants it reads among it. */
  readonly run: (code: RunCode) => readonly RunCode[];
  /** The functions `calls` run. */
  readonly runBy: (calls: readonly ReachedCall[]) => readonly RunCode[];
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

/** A type an `any` holds, and the `any` types, keyed, it was put into as written to reach it. */
interface Held {
  readonly member: Type;
  readonly putInto: Set<string>;
}

/** What a module's code brings together. */
interface Brought {
  /** The conversions found that it reports, each in its own code. */
  readonly reported: readonly Found[];
  /** Every conversion found among the code it runs, keyed. */
  readonly keys: ReadonlySet<string>;
}

const none: Brought = { reported: [], keys: new Set() };

export class HeldMembers {
  readonly #checker: CheckerContext;
  readonly #code: CodeRun;
  /** Whether a module's code reads an `any` out of another, or out of a type not known yet. */
  readonly #reads: EntryTable<CheckerNote, ModuleId, boolean>;
  readonly #brought: EntryTable<CheckerNote, ModuleId, Brought>;

  constructor(checker: CheckerContext, code: CodeRun) {
    this.#checker = checker;
    this.#code = code;
    this.#reads = checker.entries.table({
      name: 'reads out of an any',
      compute: (module) => this.#readsIn(module),
    });
    this.#brought = checker.entries.table({
      name: 'held members brought together',
      compute: (module) => this.#broughtBy(module),
      // Modules importing each other each report what their own code brings together.
      cyclic: { standIn: () => none },
    });
  }

  /** The conversions found that `code`'s module reports in `code` (the banner). */
  foundIn(code: RunCode): readonly SitedConversion[] {
    const module = this.#checker.moduleOf(code);
    return this.#brought.get(module).reported.filter((found) => found.code === code);
  }

  #readsIn(module: ModuleId): boolean {
    const tree = this.#checker.inputs.treeOf(module);
    return this.#code
      .own(module)
      .filter((code) => nodesUnder(tree, code).some(({ kind }) => patternKinds.has(kind)))
      .some((code) =>
        this.#code.bodies(code).some((body) => conversionsReadBy(this.#checker, body).length > 0),
      );
  }

  /** The conversions `code` makes as written, in it. */
  made(code: RunCode): readonly MadeConversion[] {
    return this.#code.conversions(code).map((each) => ({ ...each, code }));
  }

  #broughtBy(module: ModuleId): Brought {
    const checker = this.#checker;
    if (!checker.inputs.modules().some((each) => this.#reads.get(each))) {
      return none;
    }
    const own = new Set(this.#code.own(module));
    const { run, made, found } = this.#closedOver(own);
    const elsewhere = [...new Set([...run].map((code) => checker.moduleOf(code)))]
      .filter((other) => other !== module)
      .map((other) => this.#brought.get(other).keys);
    const reported = found.flatMap((each) =>
      this.#reportedAt(each, made, own, elsewhere).map((at) => ({ ...each, ...at })),
    );
    return { reported, keys: new Set(found.map(({ key }) => key)) };
  }

  /**
   * The code `roots` run, the conversions it makes and those they find: the witnesses a
   * conversion found carries run too, so what they reach is read in turn, until none is found.
   */
  #closedOver(roots: Iterable<RunCode>) {
    const run = new Set<RunCode>();
    const made: MadeConversion[] = [];
    let found: readonly Found[] = [];
    for (let pending = [...roots]; pending.length > 0; ) {
      for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        if (!run.has(next)) {
          run.add(next);
          made.push(...this.made(next));
          pending.push(...this.#code.run(next));
        }
      }
      found = this.foundAmong(made);
      pending = found
        .flatMap((each) => this.#code.runBy(carriedBy(this.#checker, each)))
        .filter((code) => !run.has(code));
    }
    return { run, made, found };
  }

  /**
   * The conversions `made` find (the banner), each as the read making it stands, in its code: a
   * type follows every chain of moves, and is found where one names a trait it wasn't put in for.
   */
  foundAmong(made: readonly MadeConversion[]): readonly Found[] {
    if (!made.some(isMove)) {
      return [];
    }
    const { typeKeys } = this.#checker;
    const held = new Map<string, Map<string, Held>>();
    const holding = (any: AnyType) => {
      const key = typeKeys.typeKey(any);
      const members = held.get(key) ?? new Map<string, Held>();
      held.set(key, members);
      return members;
    };
    for (const { conversion } of made) {
      if (isPut(this.#checker, conversion)) {
        const { to, member } = conversion;
        const into = holding(to);
        const key = typeKeys.typeKey(member);
        into.set(key, { member, putInto: new Set([typeKeys.typeKey(to)]) });
      }
    }
    const moves = made.filter(isMove);
    const found = new Map<string, Found>();
    // Round after round, until a round moves nothing: a chain of moves is no longer than they are.
    for (let moved = true; moved; ) {
      moved = moves.some((move) => this.#moves(move, holding, found));
    }
    return [...found.values()];
  }

  /**
   * Moves what the `any` `move` reads out of holds into the `any` read, where that may hold it,
   * adding to `found` each type moved into an `any` naming a trait the first didn't: whether it
   * moved any, or told one moved before of another `any` it was put into.
   */
  #moves(
    move: MadeConversion,
    holding: (any: AnyType) => Map<string, Held>,
    found: Map<string, Found>,
  ): boolean {
    const { typeKeys, traitObjects } = this.#checker;
    const { to, member: from } = move.conversion;
    if (from.kind !== 'any') {
      return false;
    }
    const into = holding(to);
    const isNamedAnew = !traitObjects.holds(from, to);
    let moved = false;
    for (const [memberKey, { member, putInto }] of holding(from)) {
      const there = into.get(memberKey);
      if (there !== undefined || traitObjects.canHold(member, to)) {
        const known = there?.putInto ?? new Set<string>();
        const { size } = known;
        for (const each of putInto) {
          known.add(each);
        }
        moved ||= there === undefined || known.size > size;
        into.set(memberKey, { member, putInto: known });
        // An `any` of traits among the first's carries nothing the value didn't carry in.
        if (isNamedAnew) {
          const key = `${memberKey} ${typeKeys.typeKey(to)}`;
          found.set(key, { ...move, conversion: { to, member }, key, putInto: known });
        }
      }
    }
    return moved;
  }

  /**
   * Where the module of `own` reports `found`, of the conversions `made` among the code it runs:
   * at each value its own code puts in that the moves lead on to the read; nowhere where the code
   * of one other module brings it together alone (`elsewhere`).
   */
  #reportedAt(
    found: Found,
    made: readonly MadeConversion[],
    own: ReadonlySet<RunCode>,
    elsewhere: readonly ReadonlySet<string>[],
  ): readonly Pick<MadeConversion, 'site' | 'code'>[] {
    const { typeKeys } = this.#checker;
    const memberKey = typeKeys.typeKey(found.conversion.member);
    const puts = made.filter(
      ({ code, conversion: { to, member } }) =>
        own.has(code) &&
        member.kind !== 'any' &&
        typeKeys.typeKey(member) === memberKey &&
        found.putInto.has(typeKeys.typeKey(to)),
    );
    if (puts.length > 0) {
      return puts.map(({ site, code }) => ({ site, code }));
    }
    if (own.has(found.code)) {
      return [{ site: found.site, code: found.code }];
    }
    if (elsewhere.some((keys) => keys.has(found.key))) {
      return [];
    }
    for (const code of own) {
      const reaching = this.#code
        .calls(code)
        .find(({ call }) => this.#runs(call.function, found.code));
      if (reaching !== undefined) {
        return [{ site: reaching.site, code }];
      }
    }
    return [];
  }

  /** Whether `from`'s code runs `code`, through any code it runs as written. */
  #runs(from: FunctionDeclaration, code: RunCode): boolean {
    const seen = new Set<RunCode>();
    const pending: RunCode[] = [from];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      if (next === code) {
        return true;
      }
      if (!seen.has(next)) {
        seen.add(next);
        pending.push(...this.#code.run(next));
      }
    }
    return false;
  }
}

/** The calls the witnesses `found` carries make, at its site. */
export function carriedBy(
  checker: Pick<CheckerContext, 'traitObjects'>,
  { site, conversion }: SitedConversion,
): readonly ReachedCall[] {
  return (callsPutIn(checker, conversion) ?? []).map((call) => ({ site, call }));
}

/** The nodes holding a pattern, which alone narrow an `any` to another (§11.3). */
const patternKinds: ReadonlySet<NodeOf<string>['kind']> = new Set(['Is', 'IsNot', 'MatchCase']);

/** Whether `conversion` puts in a value of a type known here, whose witnesses are named. */
function isPut(checker: Pick<CheckerContext, 'traitObjects'>, conversion: Conversion): boolean {
  return conversion.member.kind !== 'any' && witnessesPutIn(checker, conversion) !== undefined;
}

/** Whether `made` reads an `any` out of another: a conversion of an `any`. */
export function isMove({ conversion }: MadeConversion): boolean {
  return conversion.member.kind === 'any';
}
