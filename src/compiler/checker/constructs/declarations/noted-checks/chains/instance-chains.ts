/**
 * The witnesses an instantiation instantiates with no call written, and whether following them ends
 * (§5.5, §8.1, §8.3). An instantiation decides values put into an `any` that its function left it
 * (../left-conversions.ts), and a read `annotations<any(C), S, K>()` puts each annotation it takes
 * into the `any` asked for, as a value written there would be, in no body: the witnesses each
 * carries are instantiated with it (`carriedBy`). A witness may decide more in turn,
 * `counts<S>(self: Box<S>)` reading the annotations of `S`, so the instances make a chain, and one
 * whose declarations grow their own argument has no end: `@Box<Grow<Array<S>>>{1}` on `Grow<S>`
 * reads `Grow<Array<Int>>` after `Grow<Int>`, for good.
 *
 * - **One step, whoever walks.** A chain is advanced and ended in one place (`stepsFrom`): the
 *   instances a value carries, the edges each makes, whether those close a growing cycle, and
 *   what the instance decides. The check of one instantiation walks it over what the instances
 *   decide (`followed`); the closure of what an `any` holds (../../expansion/held-closure.ts) walks
 *   it too, giving between two steps what only it knows: the conversions a read out of an `any`
 *   finds.
 * - **A chain's edges are its own** (`Link.edges`): each value carries those of the steps that
 *   led to it. Pooled over a program, two chains that never meet would close a cycle neither
 *   makes, and one's answer would depend on what else the program runs.
 * - **The end is a cycle over declarations**, as the expansion rule finds one (../../expansion/
 *   edges.ts): the nodes are the type parameters of the annotated declarations read and of the
 *   functions instantiated, an edge leads from a parameter a conversion's written types name to
 *   the parameters of the function its witness instantiates, and of the declaration that reads
 *   next, and a cycle holding an expanding edge is endless.
 * - **The edges are learned from the instances the chain visits.** Whether an annotation converts
 *   into the `any` asked for is decided only at an instantiation: `Box<Grow<Array<S>>>` into
 *   `any(Counts)` is refused with `S` open where `counts` asks `S: Describe`, and holds for `Int`.
 *   So conformance is asked of each instance, the ordinary way, and the chain is followed only
 *   until its declarations close a growing cycle: at the first step for the one above.
 * - **An edge is whole only where that is read off what is written:** the witness taking the
 *   value as its receiver, its type parameters standing for the value's type arguments
 *   (`receiverArguments`); the value's type being a type parameter itself, whose witnesses take
 *   parts of its argument; and the subject a witness reads naming the next declaration with the
 *   parameter itself, or being the parameter. Anything else that may carry a parameter on, a
 *   witness's own witnesses, a receiver taking an argument apart, a computed type, is an expanding
 *   edge: what it keeps of the argument isn't written, and taking it as growing only refuses.
 * - **The type asked for grows a chain too:** `shows<X>` reading `annotations<any(Shows<Array<X>>),
 *   Marked>()` instantiates `shows<Array<X>>`, whatever `Marked` carries. So a parameter the type
 *   asked for names leads to those of each witness carried: whole where it is a trait's argument
 *   as written, `Counts<X>`, which a witness takes as it is or in part, so one instance reads
 *   itself; expanding where the argument is built from it.
 * - **It ends:** a chain of distinct instances without end grows an argument, through edges that
 *   close a cycle among the finitely many declarations, one of them expanding.
 *
 * Rejected: edges asked with the declaration's parameters open, as a function's calls give them.
 * Conformance refuses there what an instance meets (above), and the chain it then misses never
 * ends. Rejected: a depth bound on the chain, which doesn't tell an endless one from a deep one,
 * and ran a check out of memory before two growing annotations met it.
 */

import type { EntryTable } from '../../../../../../foundation/structures/memo/entries/index.ts';
import { type TypeBinder, typeParametersOf } from '../../../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../../../syntax/declarations/functions.ts';
import type { CheckerContext, CheckerNote } from '../../../../contexts/context.ts';
import { witnessCallsPutIn } from '../../../../rules/reach/carried-witnesses.ts';
import type { FunctionCall } from '../../../../surface/calls/resolved-call.ts';
import {
  annotationsTaken,
  writtenReaders,
} from '../../../../surface/declared/annotations/annotation-answers.ts';
import {
  type AnnotationQuery,
  askedTypes,
  concreteQuery,
} from '../../../../surface/declared/annotations/annotation-queries.ts';
import { type Conversion, conversionsOf } from '../../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../../types/parts/knowing.ts';
import { type Substitution, substitute } from '../../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../../types/parts/substitution-building.ts';
import { mentionsError, openKeysIn } from '../../../../types/parts/type-parts.ts';
import { rangedNames } from '../../../../types/type/fields/ranged-keys.ts';
import type { OpenKey, Type } from '../../../../types/type/index.ts';
import { literalType } from '../../../../types/type/literals.ts';
import {
  type ArgumentEdge,
  argumentEdges,
  growingAmong,
  isGeneric,
} from '../../expansion/edges.ts';
import type { DecidedConversion, Instance, LeftConversions, Written } from '../left-conversions.ts';
import { ChainEdges } from './chain-edges.ts';
import { argumentsRead, namesWhole } from './written-arguments.ts';

/** A read a function reaches, as its code asks it and as an instantiation decides it. */
export interface DecidedRead {
  readonly open: AnnotationQuery;
  readonly decided: AnnotationQuery;
}

/** A call a value carries into an `any`: a witness's, or one a witness makes of its own. */
export interface CarriedCall {
  readonly call: FunctionCall;
  /** Whether the call is the witness itself, taking the value as its receiver. */
  readonly isWitness: boolean;
}

/** A value put into an `any` as a chain of instances reaches it. */
export interface Link {
  readonly conversion: Conversion;
  /** The type asked for as written where an instantiation decided it; none where code wrote it. */
  readonly asking: Written | undefined;
  /**
   * The value's type as written, wherever an instantiation decided it: several for a value a read
   * out of an `any` finds, written where each value it may be was put in.
   */
  readonly members: readonly Written[];
  /** The edges of the steps that led to it: its chain's alone, never another's. */
  readonly edges: ChainEdges;
}

/** One step of a chain: an instance a link's value carries, and what it decides. */
export interface Step {
  readonly call: FunctionCall;
  /** The chain's edges, this step's among them. */
  readonly edges: ChainEdges;
  /** Whether the step closes a growing cycle of its chain, so the chain has no end. */
  readonly grows: boolean;
  /** What the instance decides is put into an `any`; nothing where the chain has no end. */
  readonly decided: readonly DecidedConversion[];
}

export class InstanceChains {
  readonly #checker: CheckerContext;
  readonly #reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[];
  /**
   * What each instance decides and each conversion carries, kept by their keys: a walk of what
   * an `any` holds asks both of one instance wherever a value carries it.
   */
  readonly #decided: EntryTable<CheckerNote, string, readonly DecidedConversion[], Instance>;
  readonly #carried: EntryTable<CheckerNote, string, readonly CarriedCall[], Conversion>;

  /**
   * `reads` gives each function's reads, closed over the calls it makes (../annotation-reads.ts).
   */
  constructor(
    checker: CheckerContext,
    reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[],
    left: LeftConversions,
  ) {
    this.#checker = checker;
    this.#reads = reads;
    this.#decided = checker.entries.table({
      name: 'conversions an instance decides',
      compute: (_key, call) => [...left.decidedBy(call), ...this.#taken(call)],
    });
    this.#carried = checker.entries.table({
      name: 'calls a conversion carries',
      compute: (_key, conversion) =>
        (witnessCallsPutIn(checker, conversion) ?? []).flatMap(({ witness, calls }) =>
          calls.map((call) => ({ call, isWitness: call === witness })),
        ),
    });
  }

  /** Each read `call`'s function reaches whose types its type arguments decide, once per field. */
  decided({ function: declaration, typeArguments }: Instance): readonly DecidedRead[] {
    const { typeRules } = this.#checker;
    const given = substitutionFor(declaration.typeParameters, typeArguments);
    const concrete = (type: Type) => substitute(type, given, typeRules);
    return this.#reads(declaration).flatMap((open) =>
      perField(concreteQuery(open, concrete))
        .filter(isDecided)
        .map((decided) => ({ open, decided })),
    );
  }

  /**
   * Every value `call` decides is put into an `any` (§8.3): what its function left it, and each
   * annotation a read it decides takes, into the type asked for.
   */
  decidedBy(call: Instance): readonly DecidedConversion[] {
    return this.#decided.get(instanceKey(this.#checker.typeKeys, call), call);
  }

  /** The calls the witnesses `conversion` puts into its `any` make. */
  carriedBy(conversion: Conversion): readonly CarriedCall[] {
    const { typeKeys } = this.#checker;
    const key = `${typeKeys.typeKey(conversion.member)} ${typeKeys.typeKey(conversion.to)}`;
    return this.#carried.get(key, conversion);
  }

  /**
   * The steps from `link` (the banner): one for each instance its value carries that `isNew`
   * takes, with what the instance decides, unless the step closes a growing cycle of the chain's
   * own edges. The one place a chain is advanced and ended, whoever walks it.
   */
  stepsFrom(link: Link, isNew: (call: FunctionCall) => boolean): readonly Step[] {
    return this.carriedBy(link.conversion).flatMap((carried) => {
      const { call } = carried;
      const isInstance = isGeneric(call.function) && call.typeArguments.every(isKnown);
      if (!(isInstance && isNew(call))) {
        return [];
      }
      const edges = link.edges.joined(this.#edgesOf(carried, link));
      // A step adding no edge closes no cycle the chain didn't have.
      const grows = edges !== link.edges && growingAmong(edges.all).growing.length > 0;
      return [{ call, edges, grows, decided: grows ? [] : this.decidedBy(call) }];
    });
  }

  /**
   * The calls the values `call` decides with no code writing them carry into an `any`, none where
   * the chain of instances they start has no end (the banner), which is asked before following
   * one; and whether that is this walk's to report: a chain an annotation is on. One of values
   * code leaves alone is a cycle of the expansion graph (../../expansion/functions.ts), reported at
   * the call growing it.
   */
  followed(call: Instance): { readonly carried: readonly FunctionCall[]; readonly grows: boolean } {
    const { typeKeys } = this.#checker;
    const first = this.decidedBy(call).filter(({ by }) => by !== 'code');
    const visited = new Set<string>();
    const isNew = (carried: FunctionCall) => {
      const key = instanceKey(typeKeys, carried);
      return !visited.has(key) && visited.add(key) !== undefined;
    };
    const linked = (decided: DecidedConversion, edges: ChainEdges, isTaken: boolean) => ({
      ...linkOf(decided, edges),
      isTaken: isTaken || decided.by === 'annotation',
    });
    const pending = first.map((each) => linked(each, ChainEdges.none, false));
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const { isTaken } = next;
      for (const step of this.stepsFrom(next, isNew)) {
        if (step.grows) {
          return { carried: [], grows: isTaken };
        }
        pending.push(...step.decided.map((each) => linked(each, step.edges, isTaken)));
      }
    }
    return {
      carried: first.flatMap(({ conversion }) =>
        this.carriedBy(conversion).map((each) => each.call),
      ),
      grows: false,
    };
  }

  /** Each annotation the reads `reader` decides take, put into the `any` asked for. */
  #taken(reader: Instance): readonly DecidedConversion[] {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    const own = typeParametersOf(reader.function.typeParameters);
    return this.decided(reader)
      .filter(({ decided }) => decided.read === 'every')
      .flatMap(({ open, decided }) => {
        const { subject, target, asked } = decided;
        const read =
          target.kind === 'declaration' && subject.kind === 'nominal'
            ? typeParametersOf(subject.entity.declaration.typeParameters)
            : [];
        // The type asked for names the function's type parameters, the annotation those of the
        // declaration read: never each other's.
        const names = new Set<OpenKey>([...own, ...read]);
        return annotationsTaken(readers, decided).flatMap(({ annotation, type }) => {
          const fit = checker.fitOf(type, asked);
          const conversions =
            fit === undefined ? [] : conversionsOf(checker, { from: type, into: asked, fit });
          return conversions.map((conversion) => ({
            conversion,
            written: { asked: open.asked, member: annotation.type, names },
            by: 'annotation' as const,
          }));
        });
      });
  }

  /**
   * The edges `carried` makes (the banner): from each type parameter the type asked for names;
   * and from each the value's type names, as each of `members` writes it.
   */
  #edgesOf(carried: CarriedCall, { asking, members }: Link): readonly ArgumentEdge[] {
    const reaching = typeParametersOf(carried.call.function.typeParameters);
    const asked =
      asking === undefined
        ? []
        : namedIn(asking.asked, asking.names).flatMap((from) =>
            reaching.map((to) => ({ from, to, expanding: !namesWhole(asking.asked, from) })),
          );
    return [
      ...asked,
      ...members.flatMap((written) => [
        ...this.#witnessEdges(carried, written),
        ...this.#subjectEdges(carried, written),
      ]),
    ];
  }

  /** From each type parameter the value's type names to those of the function `call` instantiates. */
  #witnessEdges(
    { call, isWitness }: CarriedCall,
    { member, names }: Written,
  ): readonly ArgumentEdge[] {
    const named = namedIn(member, names);
    const reaching = typeParametersOf(call.function.typeParameters);
    const written = isWitness ? this.#receiverArguments(call.function, member) : undefined;
    if (written !== undefined) {
      return argumentEdges(
        names,
        call.function.typeParameters,
        reaching.map((parameter) => written.get(parameter) ?? member),
      );
    }
    // The value's type is the parameter itself: its witnesses take parts of its argument.
    const isPart = member.kind === 'parameter';
    return named.flatMap((from) => reaching.map((to) => ({ from, to, expanding: !isPart })));
  }

  /**
   * From each type parameter the value's type names to those of each declaration `call`'s reads
   * read in turn.
   */
  #subjectEdges(
    { call, isWitness }: CarriedCall,
    { member, names }: Written,
  ): readonly ArgumentEdge[] {
    const named = namedIn(member, names);
    if (named.length === 0) {
      return [];
    }
    const reached = substitutionFor(call.function.typeParameters, call.typeArguments);
    const { typeRules } = this.#checker;
    const callee = new Set<OpenKey>(typeParametersOf(call.function.typeParameters));
    const written = isWitness ? this.#receiverArguments(call.function, member) : undefined;
    return this.#reads(call.function)
      .filter(({ subject }) => openKeysIn(subject).some((key) => callee.has(key)))
      .flatMap(({ subject }) => {
        const next = substitute(subject, reached, typeRules);
        const parameters = next.kind === 'nominal' ? next.entity.declaration.typeParameters : [];
        const whole = written === undefined ? undefined : substitute(subject, written, typeRules);
        if (whole?.kind === 'nominal' && next.kind === 'nominal' && whole.entity === next.entity) {
          return argumentEdges(names, parameters, whole.arguments);
        }
        // The subject is the parameter itself: the declaration read next is its argument's, whose
        // own arguments are parts of it, never more.
        const isPart = whole?.kind === 'parameter' && names.has(whole.declaration);
        return named.flatMap((from) =>
          typeParametersOf(parameters).map((to) => ({ from, to, expanding: !isPart })),
        );
      });
  }

  /**
   * What `witness`'s type parameters are, read off the type of the value it takes as its
   * receiver, as written; undefined where one of them isn't an argument of that type whole.
   */
  #receiverArguments(witness: FunctionDeclaration, member: Type): Substitution | undefined {
    const [receiver] = this.#checker.parametersOf(witness);
    const own = new Set<OpenKey>(typeParametersOf(witness.typeParameters));
    const found = new Map<OpenKey, Type>();
    const isRead =
      receiver !== undefined &&
      argumentsRead(receiver.type, member, own, found) &&
      found.size === own.size;
    return isRead ? found : undefined;
  }
}

/** `decided` as a link of the chain whose edges so far are `edges`. */
export function linkOf({ conversion, written }: DecidedConversion, edges: ChainEdges): Link {
  return { conversion, asking: written, members: [written], edges };
}

/** The type parameters among `names` that `type` names. */
function namedIn(type: Type, names: ReadonlySet<OpenKey>): readonly TypeBinder[] {
  return openKeysIn(type).filter((key): key is TypeBinder => names.has(key));
}

/** What tells one instance of a function from another: the function and its type arguments. */
export function instanceKey(
  typeKeys: CheckerContext['typeKeys'],
  { function: declaration, typeArguments }: Instance,
): string {
  return [typeKeys.identityOf(declaration), ...typeArguments.map(typeKeys.typeKey)].join(' ');
}

/** `query` once per field its key ranges over; itself where its key ranges over none. */
function perField(query: AnnotationQuery): readonly AnnotationQuery[] {
  const { target } = query;
  const names = target.kind === 'field' ? rangedNames(target.key) : undefined;
  return names === undefined
    ? [query]
    : names.map((name) => ({ ...query, target: { kind: 'field', key: literalType(name) } }));
}

/** Whether every type `query` asks of is known, so the annotations it finds are. */
function isDecided(query: AnnotationQuery): boolean {
  return askedTypes(query).every((type) => isKnown(type) && !mentionsError(type));
}
