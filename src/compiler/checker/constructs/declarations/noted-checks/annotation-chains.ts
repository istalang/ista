/**
 * The witnesses a read by trait instantiates, and whether following them ends (§5.5, §8.1). A read
 * `annotations<any(C), S, K>()` puts each annotation it takes into the `any` asked for, as a value
 * written there would be, in no body: the witnesses the annotation carries are instantiated where
 * the read is decided (`carried`), and judged as any instantiation is. A witness may read again,
 * `counts<S>(self: Box<S>)` reading the annotations of `S`, so the reads decided make a chain,
 * and one whose declarations grow their own argument has no end: `@Box<Grow<Array<S>>>{1}` on
 * `Grow<S>` reads `Grow<Array<Int>>` after `Grow<Int>`, for good.
 *
 * - **The end is a cycle over declarations**, as the expansion rule finds one (../expansion/
 *   edges.ts): the nodes are the type parameters of the annotated declarations read, an edge leads
 *   from a parameter an annotation's written type names to the parameters of the declaration its
 *   witness reads next, and a cycle holding an expanding edge is endless (`growsFrom`).
 * - **The edges are learned from the instances the chain visits.** Whether an annotation converts
 *   into the `any` asked for is decided only at an instantiation: `Box<Grow<Array<S>>>` into
 *   `any(Counts)` is refused with `S` open where `counts` asks `S: Describe`, and holds for `Int`.
 *   So conformance is asked of each instance, the ordinary way, and the chain is followed only
 *   until its declarations close a growing cycle: at the first step for the one above.
 * - **An edge is whole only where that is read off what is written:** the witness taking the
 *   annotation as its receiver, its type parameters standing for the annotation's arguments
 *   (`receiverArguments`), and the subject it reads naming the next declaration with the
 *   parameter itself, or being the parameter. Anything else that may carry a parameter on, a
 *   witness's own witnesses, a receiver taking an argument apart, a computed type, is an expanding
 *   edge: what it keeps of the argument isn't written, and taking it as growing only refuses.
 * - **It ends:** a chain of distinct instances without end grows an argument, through edges that
 *   close a cycle among the finitely many declarations, one of them expanding.
 *
 * Rejected: edges asked with the declaration's parameters open, as a function's calls give them.
 * Conformance refuses there what an instance meets (above), and the chain it then misses never
 * ends. Rejected: a depth bound on the chain, which doesn't tell an endless one from a deep one,
 * and ran a check out of memory before two growing annotations met it.
 */

import { type TypeBinder, typeParametersOf } from '../../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { functionCallsWithin } from '../../../surface/calls/call-walks.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import {
  annotationsTaken,
  writtenReaders,
} from '../../../surface/declared/annotations/annotation-answers.ts';
import {
  type AnnotationQuery,
  askedTypes,
  concreteQuery,
} from '../../../surface/declared/annotations/annotation-queries.ts';
import { conversionsOf, witnessesPutIn } from '../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { type Substitution, substitute } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { mentionsError, openKeysIn } from '../../../types/parts/type-parts.ts';
import { rangedNames } from '../../../types/type/fields/ranged-keys.ts';
import {
  type NominalType,
  type OpenKey,
  parameterType,
  type Type,
} from '../../../types/type/index.ts';
import { literalType } from '../../../types/type/literals.ts';
import { type ArgumentEdge, argumentEdges, growingAmong } from '../expansion/edges.ts';

/** A function at its type arguments, which a read decided instantiates. */
interface Instance {
  readonly declaration: FunctionDeclaration;
  readonly typeArguments: Substitution;
}

/** A call a read's annotation carries into the `any` asked for, and the annotation carrying it. */
interface Carried {
  readonly call: FunctionCall;
  /** The annotation as written, on the declaration read. */
  readonly annotation: NominalType;
  /** The declaration read, whose type parameters the annotation may name; none for a field's. */
  readonly read: NominalType | undefined;
  /** Whether the call is the witness itself, taking the annotation as its receiver. */
  readonly isWitness: boolean;
}

export class AnnotationChains {
  readonly #checker: CheckerContext;
  readonly #reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[];

  /** `reads` gives each function's reads, closed over the calls it makes (annotation-reads.ts). */
  constructor(
    checker: CheckerContext,
    reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[],
  ) {
    this.#checker = checker;
    this.#reads = reads;
  }

  /** Each read `declaration` reaches whose types `typeArguments` decide, once per field. */
  decided(declaration: FunctionDeclaration, typeArguments: Substitution): AnnotationQuery[] {
    const { typeRules } = this.#checker;
    const concrete = (type: Type) => substitute(type, typeArguments, typeRules);
    return this.#reads(declaration)
      .flatMap((read) => perField(concreteQuery(read, concrete)))
      .filter(isDecided);
  }

  /** The calls the annotations `declaration`'s reads take carry into the `any` types asked for. */
  carried(declaration: FunctionDeclaration, typeArguments: Substitution): readonly FunctionCall[] {
    return this.#carriedBy({ declaration, typeArguments }).map(({ call }) => call);
  }

  /** Whether the chain of reads `declaration` starts at `typeArguments` has no end (the banner). */
  growsFrom(declaration: FunctionDeclaration, typeArguments: Substitution): boolean {
    const visited = new Set<string>();
    const edges: ArgumentEdge[] = [];
    const pending: Instance[] = [{ declaration, typeArguments }];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const key = this.#keyOf(next);
      if (!visited.has(key)) {
        visited.add(key);
        for (const carried of this.#carriedBy(next)) {
          const { call } = carried;
          const reached = substitutionFor(call.function.typeParameters, call.typeArguments);
          edges.push(...this.#edgesOf(carried, reached));
          pending.push({ declaration: call.function, typeArguments: reached });
        }
        if (growingAmong(edges).growing.length > 0) {
          return true;
        }
      }
    }
    return false;
  }

  #carriedBy({ declaration, typeArguments }: Instance): readonly Carried[] {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    return this.decided(declaration, typeArguments)
      .filter(({ read }) => read === 'every')
      .flatMap((query) => {
        const { subject, target, asked } = query;
        const read =
          target.kind === 'declaration' && subject.kind === 'nominal' ? subject : undefined;
        return annotationsTaken(readers, query).flatMap(({ annotation, type }) => {
          const fit = checker.fitOf(type, asked);
          const conversions =
            fit === undefined ? [] : conversionsOf(checker, { from: type, into: asked, fit });
          return conversions
            .flatMap((conversion) => witnessesPutIn(checker, conversion) ?? [])
            .flatMap(({ witness }) =>
              witness.kind === 'call' && witness.call.kind === 'function'
                ? functionCallsWithin(witness.call).map((call) => ({
                    call,
                    annotation: annotation.type,
                    read,
                    isWitness: call === witness.call,
                  }))
                : [],
            );
        });
      });
  }

  /**
   * The edges `carried` makes, `reached` what its call's type parameters are: from each type
   * parameter of the declaration read that the annotation names, to those of each declaration the
   * call's reads read in turn.
   */
  #edgesOf(
    { call, annotation, read, isWitness }: Carried,
    reached: Substitution,
  ): readonly ArgumentEdge[] {
    const own = new Set<OpenKey>(
      read === undefined ? [] : typeParametersOf(read.entity.declaration.typeParameters),
    );
    const named = openKeysIn(annotation).filter((key): key is TypeBinder => own.has(key));
    if (named.length === 0) {
      return [];
    }
    const { typeRules } = this.#checker;
    const callee = new Set<OpenKey>(typeParametersOf(call.function.typeParameters));
    const written = isWitness ? this.#receiverArguments(call.function, annotation) : undefined;
    return this.#reads(call.function)
      .filter(({ subject }) => openKeysIn(subject).some((key) => callee.has(key)))
      .flatMap(({ subject }) => {
        const next = substitute(subject, reached, typeRules);
        const parameters = next.kind === 'nominal' ? next.entity.declaration.typeParameters : [];
        const whole = written === undefined ? undefined : substitute(subject, written, typeRules);
        if (whole?.kind === 'nominal' && next.kind === 'nominal' && whole.entity === next.entity) {
          return argumentEdges(own, parameters, whole.arguments);
        }
        // The subject is the parameter itself: the declaration read next is its argument's, whose
        // own arguments are parts of it, never more.
        const isPart = whole?.kind === 'parameter' && own.has(whole.declaration);
        return named.flatMap((from) =>
          typeParametersOf(parameters).map((to) => ({ from, to, expanding: !isPart })),
        );
      });
  }

  /**
   * What `witness`'s type parameters are, read off the `annotation` it takes as its receiver, as
   * written; undefined where one of them isn't an argument of the annotation whole.
   */
  #receiverArguments(
    witness: FunctionDeclaration,
    annotation: NominalType,
  ): Substitution | undefined {
    const [receiver] = this.#checker.parametersOf(witness);
    const own = new Set<OpenKey>(typeParametersOf(witness.typeParameters));
    const found = new Map<OpenKey, Type>();
    const isRead =
      receiver !== undefined &&
      argumentsRead(receiver.type, annotation, own, found) &&
      found.size === own.size;
    return isRead ? found : undefined;
  }

  #keyOf({ declaration, typeArguments }: Instance): string {
    const { typeKeys } = this.#checker;
    const given = typeParametersOf(declaration.typeParameters).map((parameter) =>
      typeKeys.typeKey(typeArguments.get(parameter) ?? parameterType(parameter)),
    );
    return [typeKeys.identityOf(declaration), ...given].join(' ');
  }
}

/**
 * Reads into `found` what each of `own`'s type parameters `pattern` names is in `type`, the two
 * read side by side: whether every one is a type `type` holds whole, where `pattern` names it.
 * Only a declared type's arguments are read through: what any other type keeps of its parts, a
 * union's members or a computed type's, isn't what is written.
 */
function argumentsRead(
  pattern: Type,
  type: Type,
  own: ReadonlySet<OpenKey>,
  found: Map<OpenKey, Type>,
): boolean {
  if (pattern.kind === 'parameter' && own.has(pattern.declaration)) {
    found.set(pattern.declaration, found.get(pattern.declaration) ?? type);
    return true;
  }
  if (!openKeysIn(pattern).some((key) => own.has(key))) {
    return true;
  }
  return (
    pattern.kind === 'nominal' &&
    type.kind === 'nominal' &&
    pattern.entity === type.entity &&
    pattern.arguments.length === type.arguments.length &&
    pattern.arguments.every((argument, index) => {
      const given = type.arguments[index];
      return given !== undefined && argumentsRead(argument, given, own, found);
    })
  );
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
