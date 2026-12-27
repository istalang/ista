/**
 * The checks a use notes for its module, run once the module is checked
 * (types/written/resolve-type.ts explains why later, and why every check is noted by then): the
 * arguments given for type parameters' conditions (§8.1), the type `match`es an instantiation
 * reaches, which must all reduce, and the spreading structs it reaches, whose spreads must give
 * none of their own fields (reduction-requirements.ts), the entries into `any` types it
 * reaches, which must all still fit (any-entries.ts), and the traits it asks of narrowed types,
 * which must still meet them (narrowed-traits.ts), and the reads of annotations it reaches, which
 * must read every annotation they find (annotation-reads.ts), all noted as one `instantiates` check of
 * the instantiation, the traits written after `any`, which must be object safe
 * (types/traits/object-safety.ts), and the witnesses sought there (unowned-witnesses.ts). The
 * conditions themselves are resolved in constructs/declarations/conditions/.
 *
 * A check is noted in the entry that resolved the arguments, so the module's check finds each
 * one among what it read, whatever was asked before. Each runs once per site and what it checks;
 * running one may note more, which run too. Each runs as an entry keyed by what it checks, spelled
 * (`checkKey`), so after an edit elsewhere in the module a later revision takes it over instead of
 * running it again, whether the entry noting it was taken over or computed again alike.
 */

import type { Diagnostic } from '../../../../../foundation/diagnostics/diagnostic.ts';
import { type Handlers, handlerOf } from '../../../../../foundation/structures/kind-table.ts';
import type { EntryTable } from '../../../../../foundation/structures/memo/entries/index.ts';
import type { WalkedEntries } from '../../../../../foundation/structures/memo/entries/notes.ts';
import { memo } from '../../../../../foundation/structures/memo/index.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { TypeBinder } from '../../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type {
  CheckerContext,
  CheckerNote,
  CheckNote,
  Instantiable,
  NotedCheck,
} from '../../../contexts/context.ts';
import { instantiatesCall, type UseSite, useSite } from '../../../contexts/use-site.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import {
  argumentWitnesses,
  parameterBounds,
} from '../../../resolution/conformance/parameter-bounds.ts';
import { unsafetyText } from '../../../resolution/conformance/shortfalls/wording.ts';
import { rootGoalsAt } from '../../../resolution/conformance/witnesses/root-goals.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import { isEmpty } from '../../../types/algebra/questions.ts';
import { typeKeys } from '../../../types/identity/type-keys/index.ts';
import { noSubstitution, type Substitution } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { objectUnsafety } from '../../../types/traits/object-safety.ts';
import { traitBoundSubstitution } from '../../../types/traits/trait-bounds/index.ts';
import { mustHold } from '../../../types/type/answers.ts';
import { isOpaque } from '../../../types/type/computed/computed-types.ts';
import { parameterType, type Type } from '../../../types/type/index.ts';
import { type Trait, traitNameOf } from '../../../types/type/traits/trait.ts';
import { AnnotationReads, instanceAt } from './annotation-reads.ts';
import { AnyEntries } from './any-entries.ts';
import { type InstanceChains, instanceKey } from './chains/instance-chains.ts';
import { NarrowedTraits } from './narrowed-traits.ts';
import { failureDiagnostic, ReductionRequirements } from './reduction-requirements.ts';
import { UnownedWitnesses } from './unowned-witnesses.ts';

export class NotedChecks {
  readonly #checker: CheckerContext;
  /** Each check by `checkKey`, run with the note that asked for it. */
  readonly #checks: EntryTable<CheckerNote, string, void, CheckNote>;
  readonly #requirements: ReductionRequirements;
  readonly #anyEntries: AnyEntries;
  readonly #annotationReads: AnnotationReads;
  readonly #narrowedTraits: NarrowedTraits;
  readonly #unownedWitnesses: UnownedWitnesses;
  readonly #instantiating: Instantiating;

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.#requirements = new ReductionRequirements(checker);
    this.#anyEntries = new AnyEntries(checker);
    this.#annotationReads = new AnnotationReads(checker);
    this.#narrowedTraits = new NarrowedTraits(checker);
    this.#unownedWitnesses = new UnownedWitnesses(checker);
    this.#instantiating = {
      checker,
      requirements: this.#requirements,
      anyEntries: this.#anyEntries,
      annotationReads: this.#annotationReads,
      narrowedTraits: this.#narrowedTraits,
    };
    this.#checks = checker.entries.table({
      name: 'noted checks',
      compute: (_key, { module, check }) => this.#check(module, check),
      // A value the build computes runs the checks its code noted before it runs (constants/
      // checked-clean.ts), and a check of a read of annotations asks for the annotations read: an
      // annotation reading its own item's comes back to its check, a cycle it reports (5961).
      cyclic: { standIn: () => undefined },
    });
  }

  noteCheck(module: ModuleId, check: NotedCheck): void {
    this.#checker.entries.note({ kind: 'check', module, check });
  }

  /**
   * Runs the checks noted for `module` by the entry computing now (its check) and by everything it
   * read, including any noted while running them, each once per site and what it checks.
   */
  checkNoted(module: ModuleId): void {
    const done = new Set<string>();
    for (
      let pending = this.#noted(module, done);
      pending.length > 0;
      pending = this.#noted(module, done)
    ) {
      for (const note of pending) {
        const key = checkKey(note);
        if (!done.has(key)) {
          done.add(key);
          this.#checks.get(key, note);
        }
      }
    }
  }

  /**
   * The first thing the instantiation `call` makes fails of what its function asks of it, or one
   * a read of its makes in turn does, as a diagnostic made where it is reported; undefined where
   * none fails. For whoever instantiates a call no site writes (../expansion/held-members.ts).
   */
  problemInstantiated(call: FunctionCall): InstantiationProblem | undefined {
    const judged = new Set<string>();
    const pending = [call];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const key = instanceKey(typeKeys, next);
      if (!judged.has(key)) {
        judged.add(key);
        const typeArguments = substitutionFor(next.function.typeParameters, next.typeArguments);
        const { problem, carried } = instantiated(
          this.#instantiating,
          next.function,
          typeArguments,
        );
        if (problem !== undefined) {
          return problem;
        }
        pending.push(...carried);
      }
    }
    return undefined;
  }

  /** What an instantiation decides and carries, for whoever walks instances. */
  get chains(): InstanceChains {
    return this.#annotationReads.chains;
  }

  /** Runs the check `note` asked for, read by the entry computing now. */
  runNoted(note: CheckNote): void {
    this.#checks.get(checkKey(note), note);
  }

  /**
   * Runs the check `note` asked for, outside any entry; the notes that made, but for those of the
   * entries `walked` holds.
   */
  run(note: CheckNote, walked: WalkedEntries): readonly CheckerNote[] {
    const key = checkKey(note);
    this.#checks.get(key, note);
    return this.#checks.unwalkedNotes(key, walked);
  }

  /** The checks noted for `module` among what the entry computing now reached, not yet `done`. */
  #noted(module: ModuleId, done: ReadonlySet<string>): readonly CheckNote[] {
    return this.#checker.entries
      .notesReached()
      .flatMap((note) =>
        note.kind === 'check' && note.module === module && !done.has(checkKey(note)) ? [note] : [],
      );
  }

  #check(module: ModuleId, check: NotedCheck): void {
    const checker = this.#checker;
    const checking = {
      ...this.#instantiating,
      module,
      site: useSite(checker, module, check.at),
      unownedWitnesses: this.#unownedWitnesses,
    };
    handlerOf(checkRuns, check)(checking, check);
  }
}

/** What a check runs with: its module, its site, and what checks each kind. */
interface Checking {
  readonly checker: CheckerContext;
  readonly module: ModuleId;
  readonly site: UseSite;
  readonly requirements: ReductionRequirements;
  readonly anyEntries: AnyEntries;
  readonly annotationReads: AnnotationReads;
  readonly narrowedTraits: NarrowedTraits;
  readonly unownedWitnesses: UnownedWitnesses;
}

/** How each kind of check runs at its site. */
const checkRuns: Handlers<Checking, NotedCheck, [], void> = {
  meets: ({ checker, site }, { parameter, typeArguments }) => {
    const argument = typeArguments.get(parameter);
    if (argument !== undefined) {
      argumentWitnesses(
        argument,
        parameterBounds(checker, parameter, typeArguments),
        rootGoalsAt(site),
      );
    }
  },
  instantiates: (checking, { declaration, typeArguments }) => {
    const { site } = checking;
    const { problem, carried } = instantiated(checking, declaration, typeArguments);
    if (problem !== undefined) {
      site.report(problem);
      return;
    }
    for (const call of carried) {
      instantiatesCall(site, call);
    }
    // Once judged sound: computing a value runs code.
    if (declaration.kind === 'FunctionDeclaration') {
      checking.annotationReads.computeValues(declaration, typeArguments);
    }
  },
  objectSafe: ({ checker, site }, { traitBound }) => {
    const unsafety = objectUnsafety(checker, traitBound);
    if (unsafety !== undefined) {
      site.report((at) =>
        checkerDiagnostics.notObjectSafe(at, traitNameOf(traitBound.trait), unsafetyText(unsafety)),
      );
    }
  },
  witness: ({ module, site, unownedWitnesses }, check) =>
    unownedWitnesses.check(site, module, check),
  // A written meet no instantiation fills is a mistake where it is written (§8.5).
  inhabited: ({ checker, site }, { meet, parts }) => {
    // Only a sure case is a mistake, as for a condition (conditions/checks/emptiness.ts).
    if (mustHold(isEmpty(meet, checker.typeRules), 'fails') || structMisses(checker, site, parts)) {
      const text = parts.map((part) => typeText(part)).join(' & ');
      site.report((at) => checkerDiagnostics.emptyMeet(at, text));
    }
  },
};

/** What an instantiation fails, as a diagnostic made at the site it is reported at. */
export type InstantiationProblem = (at: AnchoredSpan) => Diagnostic<AnchoredSpan>;

/** What judges an instantiation, each by what the code instantiated asks of it. */
type Instantiating = Pick<
  Checking,
  'checker' | 'requirements' | 'anyEntries' | 'annotationReads' | 'narrowedTraits'
>;

/**
 * What `declaration` makes of being instantiated by `typeArguments`: the diagnostic of the first
 * thing it fails, made at the site instantiating it; or, failing nothing, the calls its reads of
 * annotations make with no call written (annotation-reads.ts), instantiated there too.
 */
function instantiated(
  { checker, requirements, anyEntries, annotationReads, narrowedTraits }: Instantiating,
  declaration: Instantiable,
  typeArguments: Substitution,
): {
  readonly problem: InstantiationProblem | undefined;
  readonly carried: readonly FunctionCall[];
} {
  const failure = requirements.failure(declaration, typeArguments);
  if (failure !== undefined) {
    return { problem: (at) => failureDiagnostic(checker.typeMatches, at, failure), carried: [] };
  }
  if (declaration.kind !== 'FunctionDeclaration') {
    return { problem: undefined, carried: [] };
  }
  const problem =
    anyEntries.problem(declaration, typeArguments) ??
    narrowedTraits.problem(declaration, typeArguments);
  return problem === undefined
    ? annotationReads.reading(instanceAt(declaration, typeArguments))
    : { problem, carried: [] };
}

/**
 * What a check checks at its site: a parameter's constraints, a declaration's reductions, a trait's
 * object safety, or a requirement's witnesses.
 */
type Checked = TypeBinder | Instantiable | Trait | FunctionDeclaration | Type;

/** What each kind of check checks, and the types it checks it with. */
const checkedBy: Handlers<
  undefined,
  NotedCheck,
  [],
  { readonly checked: Checked; readonly typeArguments: Substitution }
> = {
  meets: (_, { parameter, typeArguments }) => ({ checked: parameter, typeArguments }),
  instantiates: (_, { declaration, typeArguments }) => ({ checked: declaration, typeArguments }),
  objectSafe: (_, { traitBound }) => ({
    checked: traitBound.trait,
    typeArguments: traitBoundSubstitution(traitBound, parameterType(traitBound.trait)),
  }),
  witness: (_, { required, traitBound, type }) => ({
    checked: required,
    typeArguments: traitBoundSubstitution(traitBound, type),
  }),
  inhabited: (_, { meet }) => ({ checked: meet, typeArguments: noSubstitution }),
};

/** Each note's `checkKey`: a note taken over keeps its key in every later revision. */
const checkKeys = new WeakMap<CheckNote, string>();

/**
 * What `note` checks, spelled whole: its module, its site's segment and offsets, what it checks by
 * identity, and its arguments by their spelled keys. An entry computed again, its value alike,
 * notes its checks again as new objects; keyed this way, they are the checks it noted before.
 */
function checkKey(note: CheckNote): string {
  const { module, check } = note;
  return memo(checkKeys, note, () => {
    const { checked, typeArguments } = handlerOf(checkedBy, check)(undefined, check);
    return JSON.stringify([
      module,
      check.kind,
      typeKeys.identityOf(check.at.segment),
      check.at.from,
      check.at.to,
      typeKeys.identityOf(checked),
      ...[...typeArguments].flatMap(([parameter, argument]) => [
        typeKeys.identityOf(parameter),
        typeKeys.spelledKey(argument),
      ]),
    ]);
  });
}

/**
 * Whether a struct type among `parts` misses what an open part is known to meet (§8.5): a struct
 * value's type is that struct, exactly, so an instantiation holding it holds that type, which must
 * then meet the open part's condition, its fields, their types and its traits alike. So
 * `U & { y: String }` and `U & { x: String }` under `U: { x: Int }` hold none.
 */
function structMisses(checker: CheckerContext, site: UseSite, parts: readonly Type[]): boolean {
  const { rootGoals } = checker;
  const open = parts.filter(isOpaque);
  return parts.some(
    (part) =>
      (part.kind === 'anonymous' ||
        (part.kind === 'nominal' && checker.fieldNamesOf(part) !== undefined)) &&
      open.some((each) => !rootGoals.meets(site, part, checker.typeRules.knownOf(each))),
  );
}
