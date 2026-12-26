/**
 * Goals asked at the root of a witness search (../conformance.ts), kept program-wide: a type meets
 * a trait the same wherever it is asked (§8.2), so one search answers
 * every site asking: calls instantiated with the same type arguments (`rootGoalsAt`), lowering's
 * trait objects, conversions, noted checks, the host boundary and codecs ask one goal at
 * many sites. Whether a type meets a trait at a site, and its witnesses, are asked here (`meetsTraitAt`,
 * `witnessesFor`, `callWitnessesFor`).
 *
 * - A goal is an entry (structures/entries), so what its search read is logged once and every
 *   site asking reads the goal, which a later revision takes over or searches again as any entry.
 * - It is kept by the spellings of its type and trait bound (witness-outcomes.ts `traitGoalKey`, by
 *   spelled keys), as what it finds and reports is spelled through them, and by what a search
 *   depends on beyond the program (use-site.ts): whether a codec trait is met by its codec alone
 *   there, and the type parameters taken there as meeting every bound; a trait goal also by whether
 *   only calls on
 *   its values need it.
 * - A search reports only at its root site, so it searches through a site recording its reports
 *   and the witnesses it sought, and each site asking makes them again at its own span: a silent
 *   one makes none.
 * - A goal reached again while its own entry runs meets nothing more (its stand-in), as a search
 *   for the instantiations a type meets does: the one way a question is answered, never a second
 *   search outside its entry. Every goal of such a cycle answers that stand-in for good
 *   (structures/entries), whatever its own search reported, so the stand-in says why at each site
 *   asking: the search doesn't end (5114). A witness giving its own type where the requirement
 *   gives an `any` type of its own trait is one: its result fits only if the goal is met already.
 */

import type { EntryTable } from '../../../../../foundation/structures/memo/entries/index.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import type { Asking, RootGoals, TraitGoal } from '../../../contexts/goals.ts';
import { type Failure, isFailure } from '../../../contexts/goals.ts';
import { judging, searchSite, type UseSite } from '../../../contexts/use-site.ts';
import type { Witness } from '../../../surface/calls/resolved-call.ts';
import { spelledSorted } from '../../../types/conditions/condition/keys.ts';
import type { EndlessSearch } from '../../../types/type/conditions/shortfalls.ts';
import type { TraitBound, Type } from '../../../types/type/index.ts';
import { meets } from '../../meets/index.ts';
import { startSearch } from './search.ts';
import { askingWith, endlessAt, maximumDepth, traitGoalKey } from './witness-outcomes.ts';

/** How a trait goal is searched from its root at a site (../conformance.ts `rootSearch`). */
export type RootSearch = (site: UseSite, goal: TraitGoal) => readonly Witness[] | Failure;

/** The root goals of `checker`'s program, each kept from what `search` finds for it. */
export function programRootGoals(checker: CheckerContext, search: RootSearch): RootGoals {
  const { typeKeys } = checker;
  const traits = new KeptGoals(checker, search, (goal) =>
    traitGoalKey(typeKeys, goal, spelledSorted),
  );
  const asking = (site: UseSite): Asking =>
    askingWith(site, startSearch(), (type, traitBound) =>
      traits.found(judging(site), { type, traitBound, onValues: false }),
    );
  return {
    witnesses: (site, goal) => traits.found(site, goal),
    meets: (site, subject, condition) => meets(subject, condition, asking(site)).kind === 'yes',
    asking,
  };
}

/** How an instantiation asks the goals its type arguments must meet, reporting at its site. */
export interface ArgumentGoals {
  /** Where the goals are asked, which an unmet member union reports at. */
  readonly site: UseSite;
  readonly witnesses: (type: Type, traitBound: TraitBound) => readonly Witness[] | Failure;
  /** How the goals' search judges a condition, reporting nothing (`meets`). */
  readonly asking: Asking;
  /** What a condition judged endless fails as, reported where its search is the root. */
  readonly endless: (found: EndlessSearch) => Failure;
}

/** A call's instantiation's goals, asked at `site` of its program's root goals. */
export function rootGoalsAt(site: UseSite): ArgumentGoals {
  const { rootGoals } = site.checker;
  return {
    site,
    witnesses: (type, traitBound) =>
      rootGoals.witnesses(site, { type, traitBound, onValues: false }),
    asking: rootGoals.asking(site),
    endless: ({ type, bound }) => endlessAt(site, startSearch(), type, bound),
  };
}

/** What a root search found, with what it made at its site, to make again at each asker's. */
interface Searched {
  readonly found: readonly Witness[] | Failure;
  readonly made: readonly ((asker: UseSite) => void)[];
}

/** What a search depends on beyond the program, as the site asking says (use-site.ts). */
type Beyond = Pick<UseSite, 'codecsAlone' | 'meetingEveryBound'>;

/** A goal as its entry is asked for: the goal, and what its search depends on beyond it. */
interface Asked {
  readonly goal: TraitGoal;
  readonly beyond: Beyond;
}

/** The root trait goals, each searched once in its entry (the banner). */
class KeptGoals {
  readonly #checker: CheckerContext;
  readonly #search: RootSearch;
  readonly #keyOf: (goal: TraitGoal) => string;
  readonly #goals: EntryTable<CheckerNote, string, Searched, Asked>;
  /** How many root searches run now, one inside another. */
  #nested = 0;

  constructor(checker: CheckerContext, search: RootSearch, keyOf: (goal: TraitGoal) => string) {
    this.#checker = checker;
    this.#search = search;
    this.#keyOf = keyOf;
    this.#goals = checker.entries.table({
      name: 'root trait goals',
      compute: (_key, asked) => this.#searched(asked),
      // Reached again while its own search runs, a goal meets nothing more (the banner).
      cyclic: { standIn: (_key, { goal }) => ({ found: 'failed', made: [endlessReport(goal)] }) },
    });
  }

  /** What `goal` finds, its reports made at `site`. */
  found(site: UseSite, goal: TraitGoal): readonly Witness[] | Failure {
    const { codecsAlone, meetingEveryBound } = site;
    const asked = { goal, beyond: { codecsAlone, meetingEveryBound } };
    const { identityOf } = this.#checker.typeKeys;
    const meetingAny = (meetingEveryBound ?? [])
      .map((each) => `${identityOf(each)} meets any `)
      .join('');
    const key = `${codecsAlone ? 'codecs alone ' : ''}${meetingAny}${this.#keyOf(goal)}`;
    const searched = this.#goals.get(key, asked);
    for (const make of searched.made) {
      make(site);
    }
    return searched.found;
  }

  /**
   * `asked` searched through a site that records what it reports and seeks. A search nested in
   * others as deep as one search may nest its goals doesn't end, as theirs doesn't: a witness
   * giving a larger type of its own (`fn child<T>(self: L<T>) -> L<Array<T>>` for an `any` type of
   * its trait) asks a new goal each time, never its own again.
   */
  #searched({ goal, beyond }: Asked): Searched {
    if (this.#nested >= maximumDepth) {
      return { found: 'failed', made: [endlessReport(goal)] };
    }
    this.#nested += 1;
    try {
      return this.#searchedAt(goal, beyond);
    } finally {
      this.#nested -= 1;
    }
  }

  #searchedAt(goal: TraitGoal, beyond: Beyond): Searched {
    const made: ((asker: UseSite) => void)[] = [];
    const site: UseSite = {
      ...searchSite(this.#checker),
      ...beyond,
      report: (report) => {
        made.push((asker) => asker.report(report));
      },
      seeksWitness: (sought) => {
        made.push((asker) => asker.seeksWitness(sought));
      },
    };
    return { found: this.#search(site, goal), made };
  }
}

/** Reports at an asker's site that the search of `goal` doesn't end. */
function endlessReport({ type, traitBound }: TraitGoal): (asker: UseSite) => void {
  return (asker) => endlessAt(asker, startSearch(), type, traitBound);
}

/** Whether `type` meets `traitBound` at the use site, reporting there when it doesn't. */
export function meetsTraitAt(site: UseSite, type: Type, traitBound: TraitBound): boolean {
  return witnessesFor(site, type, traitBound) !== undefined;
}

/** The witness of every function `traitBound` requires of `type` at `site`, or undefined. */
export function witnessesFor(
  site: UseSite,
  type: Type,
  traitBound: TraitBound,
): readonly Witness[] | undefined {
  return witnessesOf(site, { type, traitBound, onValues: false });
}

/**
 * The witnesses a call through `traitBound`'s trait on a value of `type`, a union, runs (§8.2): its
 * required functions, through its members or declared for it whole, with no associated type of the
 * union itself. Undefined after reporting at `site` why it can't be called so.
 */
export function callWitnessesFor(
  site: UseSite,
  type: Type,
  traitBound: TraitBound,
): readonly Witness[] | undefined {
  return witnessesOf(site, { type, traitBound, onValues: true });
}

function witnessesOf(site: UseSite, goal: TraitGoal): readonly Witness[] | undefined {
  const found = site.checker.rootGoals.witnesses(site, goal);
  return isFailure(found) ? undefined : found;
}
