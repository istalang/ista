/**
 * What an `any` holds, where a read takes it out into another `any` (§8.3, §11.3). A type test or a
 * pattern narrows a value of `any(Named)` to `any(Goes)`, and reading it so converts every type the
 * `any` holds that `any(Goes)` may hold too: each is put into `any(Goes)` there, its witnesses
 * instantiated with no call writing them and no conversion naming the type. The code reading knows
 * only the `any`; which types it holds is known to the code putting them in, anywhere in the
 * program. Lowering knows both, having reached every conversion (lowering/values/members/
 * holdings.ts `heldVariants`); this gives the checker the same conversions, so each is judged as a
 * written one is: the noted checks of its witnesses (../../noted-checks/), and the expansion
 * graph's edge to them (../functions.ts).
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
 *   another needs a pattern naming an `any` type, which its names tell without a check, so a
 *   program none of whose functions written with one makes such a read is answered without
 *   reading any other body.
 * - **Whatever instantiates code asks it of the code it has run** (`closure`), a build and a
 *   constant's call lowered while the program is checked: neither runs a module's check, and
 *   each has read those bodies already and reads no other, whose mistakes would be taken for its
 *   own. A module's check is the same closure over the code its own code runs.
 * - **A conversion found joins its code's conversions** (../run-code.ts `FoundIn`), at the value
 *   put in: the edges, the calls and the notes of a written one are its own. In generic code it
 *   names the function's type parameters, as the value put in does; the call instantiating the
 *   function is left that value (../run-code.ts `conversions`), so it finds the conversion again at
 *   the types it gives, and so does a value carrying the instance into an `any`, which no call
 *   writes (held-closure.ts).
 *
 * Rejected: judging at the read, where the types held aren't known. Rejected: every value put
 * into an `any` carrying the witnesses of every trait some read asks for, which keeps no chain but
 * refuses programs that never bring the two together.
 */

import { sameItems } from '../../../../../../foundation/structures/equality.ts';
import { eachReachedFrom } from '../../../../../../foundation/structures/graphs/reachable.ts';
import type { EntryTable } from '../../../../../../foundation/structures/memo/entries/index.ts';
import { memo } from '../../../../../../foundation/structures/memo/index.ts';
import type { Entity } from '../../../../../binder/entities/index.ts';
import { isStdModuleId, type ModuleId } from '../../../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../../../syntax/declarations/functions.ts';
import type { Is, IsNot, MatchCase } from '../../../../../syntax/expressions/control/match.ts';
import type { SyntaxNode, SyntaxTree } from '../../../../../syntax/tree/index.ts';
import type { Identifier } from '../../../../../syntax/tree/node.ts';
import { nodesUnder } from '../../../../../syntax/tree/traversal.ts';
import type { CheckerContext, CheckerNote } from '../../../../contexts/context.ts';
import type { RunCode } from '../../../../surface/calls/expansion-run.ts';
import {
  conversionsReadBy,
  type SitedConversion,
} from '../../../../types/fitting/any-conversions.ts';
import type { InstanceChains } from '../chains/instance-chains.ts';
import { awaitsReading } from '../chains/left-conversions.ts';
import { type CodeRun, type Ended, type Found, HeldClosure, type Overrun } from './held-closure.ts';
import { HeldTypes } from './held-types.ts';

/** What a module's code brings together. */
interface Brought {
  /** The conversions found that it reports, each in its own code. */
  readonly reported: readonly Found[];
  /** Every conversion found among the code it runs, keyed. */
  readonly keys: ReadonlySet<string>;
  /** The chains past their budget that start in its own code (`HeldClosure.overrun`). */
  readonly overrun: readonly Overrun[];
}

const none: Brought = { reported: [], keys: new Set(), overrun: [] };

export class HeldMembers {
  readonly #checker: CheckerContext;
  readonly #code: CodeRun;
  readonly #chains: InstanceChains;
  /**
   * Whether a module's code reads an `any` out of another, or may once an instantiation says its
   * types (`awaitsReading`): what ../run-code.ts leaves the calls, so the two never part.
   */
  readonly #reads: EntryTable<CheckerNote, ModuleId, boolean>;
  readonly #brought: EntryTable<CheckerNote, ModuleId, Brought>;

  /** `chains` gives what the instances a conversion carries decide (the closure's banner). */
  constructor(checker: CheckerContext, code: CodeRun, chains: InstanceChains) {
    this.#checker = checker;
    this.#code = code;
    this.#chains = chains;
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

  /**
   * The conversions found that `code`'s module reports in `code` (the banner), each instantiating
   * the witnesses it carries; none whose chain of instantiations isn't followed to its end
   * (`endedIn`).
   */
  foundIn(code: RunCode): readonly SitedConversion[] {
    return this.#reportedIn(code).filter(({ end }) => end === undefined);
  }

  /**
   * The chains of instantiations `code`'s module reports in `code` as not followed to their end:
   * those the conversions found there start, and those past their budget with none found on them.
   */
  endedIn(code: RunCode): readonly Overrun[] {
    const { overrun } = this.#brought.get(this.#checker.moduleOf(code));
    const found = this.#reportedIn(code).filter(isEnded);
    return [...found, ...overrun.filter((each) => each.code === code)];
  }

  #reportedIn(code: RunCode): readonly Found[] {
    const module = this.#checker.moduleOf(code);
    return this.#brought.get(module).reported.filter((found) => found.code === code);
  }

  /** A closure nothing was added to yet: the code run, and what its reads out of an `any` find. */
  closure(): HeldClosure {
    return new HeldClosure(this.#checker, this.#code, this.#chains, new HeldTypes(this.#checker));
  }

  #readsIn(module: ModuleId): boolean {
    const { bindings, inputs } = this.#checker;
    const tree = inputs.treeOf(module);
    // Only a pattern naming an `any` type narrows to one, and a name tells that without a check:
    // a struct's or an enum's never does, so most functions written with a pattern are left alone.
    return memo(patterned, tree, () => patternsIn(tree, this.#code.own(module)))
      .filter(
        ({ writesAny, names }) =>
          writesAny || names.some((name) => mayNameAny(bindings.entityOf(module, name))),
      )
      .some(({ code }) =>
        this.#code
          .bodies(code)
          .some(
            (body) =>
              conversionsReadBy(this.#checker, body).length > 0 ||
              body.heldReads().some(awaitsReading),
          ),
      );
  }

  /**
   * Whether any module of the program reads an `any` out of another (`#reads`). The std's modules
   * import only each other, so their answer is a matter of their trees alone: kept by them, a
   * program over the same std asks it of none of their bodies again. Asked through their entries
   * instead, each program pays their verification: 1.4 ms, 6.6 s of the 16 s the 4,500 programs of
   * functions/clashes/index.test.ts take, against 0.2 s kept so.
   */
  #readsAnywhere(): boolean {
    const { inputs } = this.#checker;
    const modules = inputs.modules();
    const std = modules.filter(isStdModuleId);
    const others = modules.filter((module) => !isStdModuleId(module));
    const trees = std.map((module) => inputs.treeOf(module));
    const [first] = trees;
    const kept = first === undefined ? undefined : stdReads.get(first);
    const isKept = kept !== undefined && sameItems<SyntaxTree>()(kept.trees, trees);
    const inStd = isKept ? kept.reads : std.some((module) => this.#reads.get(module));
    if (first !== undefined && !isKept) {
      stdReads.set(first, { trees, reads: inStd });
    }
    return inStd || others.some((module) => this.#reads.get(module));
  }

  #broughtBy(module: ModuleId): Brought {
    const checker = this.#checker;
    if (!this.#readsAnywhere()) {
      return none;
    }
    const own = new Set(this.#code.own(module));
    const closure = this.closure();
    closure.add(own);
    // Asked only for a conversion the module's own code neither puts in nor reads: another
    // module's answer reads all of its code.
    const elsewhere = (key: string) =>
      [...new Set([...closure.run].map((code) => checker.moduleOf(code)))]
        .filter((other) => other !== module)
        .some((other) => this.#brought.get(other).keys.has(key));
    return {
      reported: this.reportedAmong(closure, own, elsewhere),
      keys: new Set(closure.found.map(({ key }) => key)),
      overrun: closure.overrun.filter(({ code }) => own.has(code)),
    };
  }

  /**
   * The conversions `closure` found, each where the code of `own` reports it (the banner): none
   * for one the code of one other module brings together alone, as `elsewhere` says of its key.
   */
  reportedAmong(
    { found }: HeldClosure,
    own: ReadonlySet<RunCode>,
    elsewhere: (key: string) => boolean,
  ): readonly Found[] {
    return found.flatMap((each) =>
      this.#reportedAt(each, own, elsewhere).map((at) => ({ ...each, ...at })),
    );
  }

  /**
   * What gives the conversions `closure`, a run's, found so far, each where it is reported
   * (`#reportedByRun`): placed once, however often the run grows, and again only where more
   * values put in led to it or its chain proved endless.
   */
  placingRun(closure: HeldClosure): () => readonly Found[] {
    const { typeKeys } = this.#checker;
    const placed = new Map<string, readonly Found[]>();
    return () =>
      closure.found.flatMap((each) => {
        const id = [each.key, typeKeys.identityOf(each.site), each.puts.size, each.end?.kind];
        return memo(placed, id.join(' '), () => this.#reportedByRun(closure, each));
      });
  }

  /**
   * Where `found`, a conversion the run `closure` found, is reported as a check reports it: where
   * the module does whose own code among the code run reaches both a value put in and the read,
   * so a build names the place a check does. One no such module reports is the run's own, at the
   * value.
   */
  #reportedByRun(closure: HeldClosure, found: Found): readonly Found[] {
    const checker = this.#checker;
    const bringing = [...Map.groupBy(closure.run, (code) => checker.moduleOf(code)).values()]
      .map((codes) => {
        const own = new Set(codes);
        return { own, reached: new Set(eachReachedFrom(own, (next) => this.#code.run(next))) };
      })
      .filter(
        ({ reached }) =>
          reached.has(found.code) && [...found.puts].some((put) => reached.has(put.code)),
      );
    const reported = bringing.flatMap(({ own, reached }) =>
      this.#reportedAt(found, own, () =>
        bringing.some(
          (other) => other.own !== own && [...other.own].some((code) => reached.has(code)),
        ),
      ),
    );
    const at = reported.length > 0 ? reported : this.#reportedAt(found, closure.run, () => false);
    return at.map((place) => ({ ...found, ...place }));
  }

  /**
   * Where the module of `own` reports `found`: at each value its own code puts in that the moves
   * lead on to the read; else at the read, where that is its own; else at its call reaching the
   * read; nowhere where the code of one other module brings it together alone, as `elsewhere`
   * says of its key.
   */
  #reportedAt(
    found: Found,
    own: ReadonlySet<RunCode>,
    elsewhere: (key: string) => boolean,
  ): readonly Pick<Found, 'site' | 'code'>[] {
    const puts = [...found.puts].filter(({ code }) => own.has(code));
    if (puts.length > 0) {
      return puts.map(({ site, code }) => ({ site, code }));
    }
    if (own.has(found.code)) {
      return [{ site: found.site, code: found.code }];
    }
    if (elsewhere(found.key)) {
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
    for (const reached of eachReachedFrom<RunCode>([from], (next) => this.#code.run(next))) {
      if (reached === code) {
        return true;
      }
    }
    return false;
  }
}

/** Whether a std reads an `any` out of another, kept by its first module's tree with them all. */
const stdReads = new WeakMap<
  SyntaxTree,
  { readonly trees: readonly SyntaxTree[]; readonly reads: boolean }
>();

/** What each code of a tree is written with in its patterns: syntax alone, alike in every program. */
const patterned = new WeakMap<SyntaxTree, readonly Patterned[]>();

/** A code written with patterns: whether one writes an `any` type, and the names they hold. */
interface Patterned {
  readonly code: RunCode;
  readonly writesAny: boolean;
  readonly names: readonly Identifier[];
}

/** Each of `codes`, of `tree`, written with a pattern, with what its patterns hold. */
function patternsIn(tree: SyntaxTree, codes: readonly RunCode[]): readonly Patterned[] {
  return codes.flatMap((code) => {
    const within = nodesUnder(tree, code)
      .filter(isPatterned)
      .flatMap((node) => nodesUnder(tree, node.pattern));
    return within.length === 0
      ? []
      : [
          {
            code,
            writesAny: within.some((node) => node.kind === 'AnyType'),
            names: within.filter((node): node is Identifier => node.kind === 'Identifier'),
          },
        ];
  });
}

/** Whether `node` holds a pattern, which alone narrows an `any` to another (§11.3). */
function isPatterned(node: SyntaxNode): node is Is | IsNot | MatchCase {
  return node.kind === 'Is' || node.kind === 'IsNot' || node.kind === 'MatchCase';
}

/** The declarations a type's name is of that never name an `any` type. */
const declaredTypes: ReadonlySet<string> = new Set([
  'StructDeclaration',
  'SharedStructDeclaration',
  'ExternStructDeclaration',
  'EnumDeclaration',
]);

/**
 * Whether a name of `entity` in a pattern may name an `any` type: an alias, a type parameter, a
 * trait or a shape, `Self`, or what a namespace's member is; never a declared struct or enum, a
 * variant, a primitive or a value.
 */
function mayNameAny(entity: Entity | undefined): boolean {
  switch (entity?.kind) {
    case 'type':
      return !declaredTypes.has(entity.declaration.kind);
    case 'self':
    case 'namespace':
      return true;
    default:
      return false;
  }
}

/** Whether the chain of instantiations `found` starts isn't followed to its end (held-closure.ts). */
function isEnded(found: Found): found is EndedFound {
  return found.end !== undefined;
}

/** A conversion found whose chain of instantiations isn't followed to its end. */
type EndedFound = Found & { readonly end: Ended };
