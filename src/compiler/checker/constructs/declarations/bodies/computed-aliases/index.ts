/**
 * A type alias computed by a call (§4.6): `type Keys<R>: keyof(R) = keysOf<R>()`. A use whose type
 * arguments are all known is the type the function gives there, by one run; until then it is the
 * opaque use a type `match` alias's is (`ReducibleUse`), known by the alias's bound alone.
 *
 * - **The call is a checked body**, as a constant's initializer is, expected to give a `Type`; a
 *   use closes it with its own type arguments, so the witnesses of the function's conditions
 *   close as a constant's call's do. It is run by the one request a constant's value is
 *   (rules/computed-values/), its owner the use.
 * - **Each reduction is an entry**, by the use's key, so the same call is the same type, an edit
 *   to what the run read computes it again, and a run needing the use itself is a cycle the
 *   entries find.
 * - **Checked at each reduction**: what the function gave must meet the bound, the use's arguments
 *   in it, as a type argument meets its parameter's condition.
 * - **A failure belongs to no module**, a use being written anywhere: a run's failure, a result
 *   outside the bound and a cycle are the error type carrying why (`UnreducedUse`), which the
 *   check of each instantiation reaching it reports where it is written
 *   (noted-checks/reduction-requirements.ts). A mistake the function reaches is reported where it
 *   is, and the use is the plain error type.
 * - **The bound binds the kinds** the result may hold as an associated type requirement's does
 *   (types/traits/derived/kind-bounds.ts): what a generic body knows of an open use.
 */

import { wellKnown } from '../../../../../../foundation/language/well-known/index.ts';
import type { EntryTable } from '../../../../../../foundation/structures/memo/entries/index.ts';
import { unreachable } from '../../../../../../foundation/structures/unreachable.ts';
import type { ModuleId } from '../../../../../program/module-ids.ts';
import type { Call } from '../../../../../syntax/expressions/calls/index.ts';
import type { CheckerContext, CheckerNote } from '../../../../contexts/context.ts';
import { searchSite } from '../../../../contexts/use-site.ts';
import { checkerDiagnostics } from '../../../../diagnostics/index.ts';
import { shortfallWording } from '../../../../resolution/conformance/shortfalls/wording.ts';
import { computed } from '../../../../rules/computed-values/index.ts';
import type { CheckedBody } from '../../../../surface/body/checked-body.ts';
import type { ResolvedCall } from '../../../../surface/calls/resolved-call.ts';
import { closedInside } from '../../../../surface/calls/witness-closing/index.ts';
import type { ComputedAliasQueries } from '../../../../surface/declared/computed-aliases.ts';
import { useSubstitution } from '../../../../surface/declared/computed-aliases.ts';
import {
  substituteCondition,
  unconstrained,
} from '../../../../types/conditions/condition/index.ts';
import { sameConditionSpelled } from '../../../../types/conditions/condition/keys.ts';
import { typeKeys } from '../../../../types/identity/type-keys/index.ts';
import { isKnown } from '../../../../types/parts/knowing.ts';
import { sameNormalFormSpelled } from '../../../../types/parts/spellings.ts';
import { errorIn } from '../../../../types/parts/type-parts.ts';
import { conditionText } from '../../../../types/text/condition-text.ts';
import { withKindBounds } from '../../../../types/traits/derived/kind-bounds.ts';
import {
  type ComputedAlias,
  isComputedAlias,
} from '../../../../types/type/computed/computed-aliases.ts';
import type { ReducibleUse } from '../../../../types/type/computed/computed-types.ts';
import type { Condition } from '../../../../types/type/conditions/conditions.ts';
import type { ComputedUse, ComputingFailure } from '../../../../types/type/error-type.ts';
import type { Type } from '../../../../types/type/index.ts';
import { errorType } from '../../../../types/type/primitives.ts';
import { BodyPasses, type PassedBodies } from '../../body-passes.ts';
import { resolveCondition } from '../../conditions/reading.ts';
import { readingIn } from '../../conditions/site-reading.ts';
import { checkedCleanOf } from '../../constants/checked-clean.ts';
import { linksOf } from './links.ts';
import { typeMadeBy } from './made-types.ts';
import { computedNamedQuery } from './named.ts';

export class ComputedAliases implements ComputedAliasQueries {
  readonly #checker: CheckerContext;
  /** Each computing call, checked as a value of its own in two passes, as any body is. */
  readonly #calls: BodyPasses<Call, ModuleId>;
  /** Each bound as written, and with the kinds it implies of a use (`#boundOf`). */
  readonly #written: EntryTable<CheckerNote, ComputedAlias, Condition>;
  readonly #bounds: EntryTable<CheckerNote, ComputedAlias, Condition>;
  readonly #reductions: EntryTable<CheckerNote, string, Type, ComputedUse>;
  readonly namedBy: ComputedAliasQueries['namedBy'];

  /** The computed aliases of `checker`'s program, each call checked as `calls` checks one. */
  constructor(checker: CheckerContext, calls: PassedBodies<Call, ModuleId>) {
    this.#checker = checker;
    this.#calls = new BodyPasses(checker, calls);
    this.namedBy = computedNamedQuery(checker);
    this.#written = checker.entries.table({
      name: 'computed alias bounds as written',
      compute: (alias) =>
        resolveCondition(readingIn(checker, checker.moduleOf(alias)), alias.bound),
      equal: sameConditionSpelled,
      cyclic: { standIn: () => unconstrained },
    });
    this.#bounds = checker.entries.table({
      name: 'computed alias bounds',
      compute: (alias) => this.#boundOf(alias),
      equal: sameConditionSpelled,
      cyclic: { standIn: () => unconstrained },
    });
    this.#reductions = checker.entries.table({
      name: reductionsTable,
      compute: (key, use: ComputedUse) => this.#reduced(key, use),
      equal: sameNormalFormSpelled,
      // A run needing its own use: every use on the cycle is the error, reported where written,
      // and the cycle is the use's to say, so no function or constant on it reports its own.
      cyclic: { standIn: (key, use) => this.#cyclic(key, use), owns: true },
    });
  }

  reduce(alias: ComputedAlias, typeArguments: readonly Type[]): Type {
    const failed = typeArguments.map((each) => errorIn(each)).find((each) => each !== undefined);
    if (failed !== undefined) {
      return failed;
    }
    const use = this.#checker.typeMatches.useOf(alias, typeArguments);
    return typeArguments.every(isKnown)
      ? this.#reductions.get(typeKeys.typeKey(use), {
          declaration: alias,
          arguments: typeArguments,
        })
      : use;
  }

  boundOf(alias: ComputedAlias): Condition {
    return this.#bounds.get(alias);
  }

  bodyOf(alias: ComputedAlias): CheckedBody {
    return this.#calls.final(alias.type, this.#checker.moduleOf(alias));
  }

  callOf({ declaration, arguments: given }: ReducibleUse): ResolvedCall | undefined {
    const resolved = isComputedAlias(declaration)
      ? this.bodyOf(declaration).resolved.get(declaration.type)
      : undefined;
    if (!isComputedAlias(declaration) || resolved === undefined) {
      return undefined;
    }
    const within = { substitution: useSubstitution(declaration, given), witnesses: new Map() };
    return closedInside(resolved, within, this.#checker);
  }

  check(alias: ComputedAlias): void {
    const checker = this.#checker;
    const call = alias.type;
    this.boundOf(alias);
    const body = this.bodyOf(alias);
    const takesValues = call.arguments.length > 0 || call.trailing !== undefined || call.isOptional;
    const named = body.resolved.get(call)?.kind === 'function';
    if (body.result.kind !== 'error' && (takesValues || !named)) {
      const found = takesValues ? 'call takes values' : 'calls no named function';
      checker.report(checker.moduleOf(alias), checkerDiagnostics.computingCall(call.span, found));
    }
  }

  /** The bound `alias` writes, with the kinds it implies of its subject, a use (the banner). */
  #boundOf(alias: ComputedAlias): Condition {
    const written = this.#written.get(alias);
    return withKindBounds(this.#checker, written, { subject: 'requirement', kinds: 'implied' });
  }

  /**
   * `use` reduced by one run of its call, closed at its arguments (the banner). Asked for while
   * something its run reads is still computed, a body being checked or a struct being laid out,
   * it is on a cycle with it, whichever table that is (`Entries.cutting`).
   */
  #reduced(key: string, use: ComputedUse): Type {
    const cyclic = () => this.#cyclic(key, use);
    return this.#checker.entries.cutting(() => this.#ran(use) ?? cyclic(), cyclic);
  }

  /** The error `use`, reduced under `key`, is on a cycle: it names what it reaches itself through. */
  #cyclic(key: string, use: ComputedUse): Type {
    const path = this.#reductions.cycleOf(key);
    const links = linksOf(this.#checker, path, reductionsTable);
    return failing(use, { kind: 'cycle', links });
  }

  /** The type the run of `use`'s call gives; undefined where it needs code whose check waits on it. */
  #ran(use: ComputedUse): Type | undefined {
    const checker = this.#checker;
    const { declaration, arguments: given } = use;
    const written = this.bodyOf(declaration);
    if (!isType(checker, written.result)) {
      return errorType;
    }
    const module = checker.moduleOf(declaration);
    const substitution = useSubstitution(declaration, given);
    const owner = { kind: 'alias', declaration, arguments: given } as const;
    const body = written.instantiated(substitution, checker);
    const clean = checkedCleanOf(checker, module, owner);
    const found = computed(checker, { owner, module, body }, clean);
    if (found === undefined) {
      // A mistake the run would reach is reported where it is.
      return errorType;
    }
    if ('cycle' in found) {
      return undefined;
    }
    if ('failure' in found) {
      return failing(use, found.failure);
    }
    const rules = checker.typeRules;
    const type =
      typeMadeBy(found.form, rules) ?? unreachable('A run gave a Type no constructor makes.');
    const mistaken = errorIn(type);
    if (mistaken !== undefined) {
      return mistaken;
    }
    const site = searchSite(checker);
    const bound = substituteCondition(this.boundOf(declaration), substitution, rules);
    if (checker.rootGoals.meets(site, type, bound)) {
      return type;
    }
    // Which it lacks: what the alias writes, or only the kind a use holds where no trait says one.
    const stated = substituteCondition(this.#written.get(declaration), substitution, rules);
    return failing(
      use,
      checker.rootGoals.meets(site, type, stated)
        ? { kind: 'notSimple', result: type }
        : {
            kind: 'outsideBound',
            result: type,
            bound: conditionText(stated, shortfallWording(checker, type)),
          },
    );
  }
}

/** The table of reductions, by which a cycle's path tells a use among its entries. */
const reductionsTable = 'computed alias reductions';

/** Whether `type` is the std's `Type`, what a computing call gives. */
function isType(checker: CheckerContext, type: Type): boolean {
  return type.kind === 'nominal' && type.entity === checker.wellKnownEntity(wellKnown.type);
}

/** The error type `use` is where computing it gave no type, carrying `why` to where it is written. */
function failing(use: ComputedUse, why: ComputingFailure): Type {
  return { kind: 'error', unreduced: { use, cause: 'computed', why } };
}
