/**
 * Whether code a value's run reaches may run (orm-foundations design §2): the one rule, which
 * lowering asks of each declaration before naming it by its key, and of each body before writing it
 * (`CheckedClean`), since only lowering knows every function the call reaches, those its arguments'
 * values hold among them.
 *
 * - A function is checked as its top-level item but the item's own annotations
 *   (`checkCode`), so a mistake in its signature stops the run as one in its body does. A run
 *   needs no annotation but those its code reads, which lowering asks for itself; so an
 *   annotation whose value runs what it stands on (`@Hook{fn(): f()}` on `f`) is no cycle, and a
 *   mistaken annotation nothing reads is reported once and stops no run. The item of a constant
 *   isn't checked: checking it computes its value, which lowering asks for itself where code
 *   reads it.
 * - The item's text and names count too (mistaken-text.ts). A mistake elsewhere in its module stops
 *   nothing.
 * - What the code instantiates must hold there too (../noted-checks/index.ts), the constant's own
 *   call included: a body is written as one instantiation makes it.
 * - Instantiating what a function runs must end (§8.1), judged before its body is written, over
 *   every function the call has run so far: lowering follows an endless instantiation until the
 *   stack ends. The module check or the build reports the call that grows (expansion/functions.ts).
 * - Only what lowering or a run would break on is asked. The rules over a function's flow (its
 *   lifetimes, its lends) are left to whoever checks or uses the constant, to which the call's code
 *   is noted (`constantRun`): a build uses it with the constant, since it ran (used-code.ts).
 * - The mistake is reported where it is, so the value running into it reports nothing more.
 * - A body being checked now can't be read: its check waits on this value, as where a body's
 *   derived codec reads a `@JsonName` whose value calls that body's function. The value is
 *   computed under a cut (rules/computed-values/, `Entries.cutting`), which makes it a member of
 *   that cycle, whatever entry it reached still computing; nothing runs, and its owner reports the
 *   cycle at the value. A cycle the entries found themselves is told here (`reachedChecking`).
 * - Every answer is of the entry computing now: the constant's, or one constants share
 *   (`CheckedClean.shared`), where nothing of one constant may be noted or read, since each
 *   sharing it reaches all it holds. There the item alone is asked of, by an entry of the item
 *   (`holdsCleanCode`) every result running it reads, and the constant's own check is asked again
 *   once the shared entry is read: it reaches all the shared one did. Rejected: a shared result
 *   asking after everything it reached itself, as the constant does: hundreds of them reach the
 *   same checked code, and each walked it from nothing. And leaving out of such a walk the entries
 *   whose whole reach holds no note: four in ten of its visits stay, once for each shared result.
 */

import { memo } from '../../../../../foundation/structures/memo/index.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { Declaration } from '../../../../syntax/declarations/index.ts';
import type { SyntaxNode } from '../../../../syntax/tree/index.ts';
import {
  type CheckerContext,
  type CheckerNote,
  type CheckNote,
  isErrorNote,
} from '../../../contexts/context.ts';
import { itemHolding } from '../../../contexts/passes/holding-item.ts';
import {
  type CheckedClean,
  type CleanQuestions,
  type ValueOwner,
  valueRootOf,
} from '../../../surface/declared/constants/constant-evaluator.ts';
import { isMistakenText, textMistakesIn } from '../used-code/mistaken-text.ts';

/** What `checker` answers lowering of the entry computing the value `owner` owns, of `module`. */
export function checkedCleanOf(
  checker: CheckerContext,
  module: ModuleId,
  owner: ValueOwner,
): CheckedClean {
  const run = new Set<SyntaxNode>();
  const instantiated = checker.expansionRun();
  const reached = new ReachedMistakes(checker);
  let reachedChecking = false;
  const cyclic = () => {
    reachedChecking = true;
  };
  const own = questions(checker, {
    instantiated,
    holds: (declaring, item) => {
      checker.checkCode(declaring, item);
      // What the item's calls instantiate, and the constant's own, whose checks the modules run last.
      reached.checkNoted([declaring, module]);
      return true;
    },
    mistaken: () => reached.any(),
    cyclic,
    ran: (declaring, item) => {
      if (!run.has(item)) {
        run.add(item);
        const at = valueRootOf(owner).span;
        checker.entries.note({ kind: 'constantRun', module, at, ran: { module: declaring, item } });
      }
    },
  });
  return {
    ...own,
    reachedChecking: () => reachedChecking || checker.entries.onCycle(),
    ownSoFar: () => {
      // A constant's own initializer runs too: what it puts into an `any`, a call through it runs.
      // An annotation's value holds none (5919), and what its code calls is added as lowering
      // reads it. Added here, under the cut its value is computed in.
      if (owner.kind === 'constant') {
        instantiated.add([owner.declaration]);
      }
      reached.checkNoted([module]);
      return !(checker.entries.onCycle() || instantiated.isEndless() || reached.any());
    },
    shared: () =>
      questions(checker, {
        instantiated: checker.expansionRun(),
        holds: checker.holdsCleanCode,
        mistaken: () => checker.entries.notesMade().some(isErrorNote),
        ran: () => undefined,
        cyclic,
      }),
  };
}

/** Whose questions they are: the constant's own, or a result's that constants share. */
interface Asking {
  /** The functions run so far, whose instantiating must end. */
  readonly instantiated: ReturnType<CheckerContext['expansionRun']>;
  /**
   * Checks the code of `item`, of `declaring`, whose body is about to be read: whether it holds,
   * where that is known of the item alone; else `mistaken` says, of all the asker reached.
   */
  readonly holds: (declaring: ModuleId, item: Declaration) => boolean;
  /** Whether the entry computing now holds a mistake: its own, and where it asks, all it reached. */
  readonly mistaken: () => boolean;
  /** Told each item the call runs, of `declaring`. */
  readonly ran: (declaring: ModuleId, item: Declaration) => void;
  /** Told that a body the run reads is being checked now, its check waiting on this value. */
  readonly cyclic: () => void;
}

/** The questions of `asking`, answered by the entry computing now (the banner). */
function questions(
  checker: CheckerContext,
  { instantiated, holds, mistaken, ran, cyclic }: Asking,
): CleanQuestions {
  const isClean = (declaring: ModuleId, node: SyntaxNode, isBody: boolean) => {
    // The entries' own answer, for whichever entry asks: lowering's own among them, so the value's
    // owner is told, its entry not yet known to be on the cycle.
    if (checker.entries.onCycle()) {
      cyclic();
      return false;
    }
    const item = itemHolding(checker, declaring, node);
    if (item === undefined) {
      return true;
    }
    ran(declaring, item);
    let held = true;
    if (isBody && node.kind === 'FunctionDeclaration') {
      instantiated.add([node]);
      held = holds(declaring, item);
      if (checker.entries.onCycle()) {
        cyclic();
        return false;
      }
    }
    // A witness a read out of an `any` finds among the code run is instantiated by no call written:
    // asked here, where the constant's call would run it, and reported by the module bringing the
    // value and the read together (../expansion/held/held-members.ts).
    return !(
      !held ||
      instantiated.failsCarried() ||
      instantiated.isEndless() ||
      isMistakenText(textMistakesIn(checker, declaring), item) ||
      mistaken()
    );
  };
  return {
    named: (declaring, node) => isClean(declaring, node, false),
    read: (declaring, node) => isClean(declaring, node, true),
  };
}

/**
 * The errors the constant's entry, computing now, has reached, and the checks noted there not run
 * yet. Lowering asks after each of a call's many functions, so each entry's notes are taken once.
 */
class ReachedMistakes {
  readonly #checker: CheckerContext;
  /** The errors of the entries it read. */
  readonly #errors: CheckerNote[] = [];
  /** The checks not run yet, by the module they stand in. */
  readonly #checks = new Map<ModuleId, Set<CheckNote>>();
  readonly #ran = new Set<CheckNote>();

  constructor(checker: CheckerContext) {
    this.#checker = checker;
  }

  /** Whether the entry computing now, or one it read, holds an error. */
  any(): boolean {
    this.#take();
    return this.#errors.length > 0 || this.#checker.entries.notesMade().some(isErrorNote);
  }

  /** Runs the checks noted in `modules`, any noted while running them included. */
  checkNoted(modules: readonly ModuleId[]): void {
    const pending = () => {
      this.#take();
      return modules.flatMap((module) => [...(this.#checks.get(module) ?? [])]);
    };
    for (let notes = pending(); notes.length > 0; notes = pending()) {
      for (const note of notes) {
        this.#ran.add(note);
        this.#checks.get(note.module)?.delete(note);
        this.#checker.runNotedCheck(note);
      }
    }
  }

  #take(): void {
    const { entries } = this.#checker;
    const read = entries.newNotesRead();
    this.#errors.push(...read.filter(isErrorNote));
    for (const note of [...entries.notesMade(), ...read]) {
      if (note.kind === 'check' && !this.#ran.has(note)) {
        memo(this.#checks, note.module, () => new Set<CheckNote>()).add(note);
      }
    }
  }
}
