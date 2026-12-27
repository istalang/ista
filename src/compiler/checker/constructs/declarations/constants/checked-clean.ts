/**
 * Whether code a value's run reaches may run (orm-foundations design §2): the one rule, which
 * lowering asks of each declaration before naming it by its key, and of each body before writing it
 * (`CheckedClean`), since only lowering knows every function the call reaches, those its arguments'
 * values hold among them.
 *
 * - A function is checked as its top-level item but the item's own annotations
 *   (`holdsCleanCode`), so a mistake in its signature stops the run as one in its body does. A run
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
 *   computed under a cut (`computed`, `Entries.cutting`), which makes it a member of
 *   that cycle, whatever entry it reached still computing; nothing runs, and its owner reports the
 *   cycle at the value, as it does one the entries found themselves (`Entries.onCycle`).
 * - Two questions, each with one answer. **Whether an item's code holds** is an entry of the item
 *   (`holdsCleanCode`), read by the constant and by a result constants share alike
 *   (`CheckedClean.shared`): hundreds of results reach the same checked code, and none walks what
 *   it reached for it. **Whether the value reached a mistake** is its own entry's: all it reached
 *   is read before anything is lowered (`ownSoFar`, the checks noted for what it instantiates run
 *   first) and once more when everything is, before the run (`holdsWhole`), for what lowering
 *   reads that is no function's code, an annotation's value among it; between the two, only what
 *   its entry notes itself. What its call ran is noted there
 *   too, and the instantiating of all it ran must end, so the questions a shared result asked are
 *   put again in the constant's entry once the result is read. Rejected: the constant asking
 *   after everything its entry reached at each question, each read's notes taken once: a cursor
 *   over the entries' log kept for it alone.
 */

import { unreachable } from '../../../../../foundation/structures/unreachable.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { Declaration } from '../../../../syntax/declarations/index.ts';
import type { SyntaxNode } from '../../../../syntax/tree/index.ts';
import { type CheckerContext, isErrorNote } from '../../../contexts/context.ts';
import { itemHolding } from '../../../contexts/passes/holding-item.ts';
import {
  type CheckedClean,
  type CleanQuestions,
  type Computed,
  type ConstantEvaluator,
  type ValueOwner,
  valueBodyOf,
  valueModuleOf,
  valueRootOf,
} from '../../../surface/declared/constants/constant-evaluator.ts';
import { isMistakenText, textMistakesIn } from '../used-code/mistaken-text.ts';

/**
 * The value `owner` owns computed by `evaluator` (`Computed`), nothing of it reported: the one way
 * a constant's, an annotation's and a computed alias's use's are. Its run may reach an entry still
 * computing beneath its own, a body being checked or a struct being laid out: it is cut there
 * (`Entries.cutting`), a member of that cycle whichever table the entry is of.
 */
export function computed(
  checker: CheckerContext,
  evaluator: ConstantEvaluator,
  owner: ValueOwner,
): Computed {
  // The entry reads its value's own checking, so a mistake there is among what it reached
  // (`ownSoFar`) and nothing of it is lowered.
  valueBodyOf(checker, owner);
  const checkedClean = checkedCleanOf(checker, owner);
  return checker.entries.cutting(
    (): Computed => {
      if (!checkedClean.ownSoFar()) {
        return undefined;
      }
      const evaluation = evaluator.evaluate({ owner, checkedClean });
      if ('reachesMistake' in evaluation) {
        // A body the run would read was being checked, its check waiting on this value.
        return checker.entries.onCycle() ? { cycle: true } : undefined;
      }
      return evaluation;
    },
    () => ({ cycle: true }),
  );
}

/** What `checker` answers lowering of the entry computing the value `owner` owns. */
function checkedCleanOf(checker: CheckerContext, owner: ValueOwner): CheckedClean {
  const module = valueModuleOf(checker, owner);
  const run = new Set<SyntaxNode>();
  const instantiated = checker.expansionRun();
  /** Whether nothing the value's entry reached holds an error: one walk of all it read. */
  const holdsWhole = () => !checker.entries.notesReached().some(isErrorNote);
  /** `holdsWhole`, as it was before anything was lowered. */
  let ownHeld: boolean | undefined;
  const own = questions(checker, instantiated, (declaring, item) => {
    if (!run.has(item)) {
      run.add(item);
      const at = valueRootOf(owner).span;
      checker.entries.note({ kind: 'constantRun', module, at, ran: { module: declaring, item } });
    }
  });
  return {
    ...own,
    ownSoFar: () => {
      if (ownHeld === undefined) {
        // A constant's own initializer runs too: what it puts into an `any`, a call through it
        // runs. An annotation's value holds none (5919), and what its code calls is added as
        // lowering reads it. Added here, under the cut its value is computed in.
        if (owner.kind === 'constant') {
          instantiated.add([owner.declaration]);
        }
        // The value's own instantiations, whose checks the modules run last.
        checker.checkNoted(module);
        ownHeld = holdsWhole();
      }
      return (
        ownHeld && !(checker.entries.onCycle() || instantiated.isEndless() || mistaken(checker))
      );
    },
    holdsWhole,
    shared: () => questions(checker, checker.expansionRun(), () => undefined),
  };
}

/** Whether the entry computing now itself noted an error. */
function mistaken(checker: CheckerContext): boolean {
  return checker.entries.notesMade().some(isErrorNote);
}

/**
 * The questions as the entry computing now answers them (the banner): over `instantiated`, the
 * functions run so far, whose instantiating must end; `ran` told each item the call runs. A body
 * being checked now, its check waiting on this value, is the entries' own answer (`onCycle`), for
 * whichever entry asks, lowering's own among them: the value's entry is on that cycle once they end.
 */
function questions(
  checker: CheckerContext,
  instantiated: ReturnType<CheckerContext['expansionRun']>,
  ran: (declaring: ModuleId, item: Declaration) => void,
): CleanQuestions {
  const isClean = (declaring: ModuleId, node: SyntaxNode, isBody: boolean) => {
    if (checker.entries.onCycle()) {
      return false;
    }
    // No answer for a node standing in no item: it would be clean unjudged.
    const item =
      itemHolding(checker, declaring, node) ??
      unreachable(`A ${node.kind} a value's run reaches stands in no item.`);
    ran(declaring, item);
    let held = true;
    if (isBody && node.kind === 'FunctionDeclaration') {
      instantiated.add([node]);
      held = checker.holdsCleanCode(declaring, item);
      if (checker.entries.onCycle()) {
        return false;
      }
    }
    return !(
      !held ||
      instantiated.isEndless() ||
      isMistakenText(textMistakesIn(checker, declaring), item) ||
      mistaken(checker)
    );
  };
  return {
    named: (declaring, node) => isClean(declaring, node, false),
    read: (declaring, node) => isClean(declaring, node, true),
  };
}
