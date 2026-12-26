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
 * - **The type asked for grows a chain too:** `shows<X>` reading `annotations<any(Shows<Array<X>>),
 *   Marked>()` instantiates `shows<Array<X>>`, whatever `Marked` carries. So a function's type
 *   parameters are nodes beside the declarations', and one the type asked for names leads to those
 *   of each witness carried: whole where it is a trait's argument as written, `Counts<X>`, which a
 *   witness takes as it is or in part, so one instance reads itself; expanding where the argument
 *   is built from it.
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
import { witnessCallsPutIn } from '../../../rules/reach/carried-witnesses.ts';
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
import { type Conversion, conversionsOf } from '../../../types/fitting/any-conversions.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { type Substitution, substitute } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { mentionsError, openKeysIn } from '../../../types/parts/type-parts.ts';
import { rangedNames } from '../../../types/type/fields/ranged-keys.ts';
import type { NominalType, OpenKey, Type } from '../../../types/type/index.ts';
import { literalType } from '../../../types/type/literals.ts';
import { typeChildren } from '../../../types/type/type-children.ts';
import { type ArgumentEdge, argumentEdges, growingAmong } from '../expansion/edges.ts';

/** A function at its type arguments, as a call instantiating it gives them. */
export type Instance = Pick<FunctionCall, 'function' | 'typeArguments'>;

/** A read a function reaches, as its code asks it and as an instantiation decides it. */
export interface DecidedRead {
  readonly open: AnnotationQuery;
  readonly decided: AnnotationQuery;
}

/** An annotation a read takes, put into the `any` asked for. */
interface Taken {
  readonly conversion: Conversion;
  /** The annotation as written, on the declaration read. */
  readonly annotation: NominalType;
  /** The declaration read, whose type parameters the annotation may name; none for a field's. */
  readonly read: NominalType | undefined;
  /**
   * The type parameters of the function reading that the type asked for names, each whole where
   * it is the type asked for or a trait's argument there, as written.
   */
  readonly asking: readonly { readonly from: TypeBinder; readonly isWhole: boolean }[];
}

/** A call a read's annotation carries into the `any` asked for, and the annotation carrying it. */
interface Carried extends Omit<Taken, 'conversion'> {
  readonly call: FunctionCall;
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
   * What the reads `call` decides put into an `any` (§8.3): each annotation one takes, into the
   * type asked for, as a value written there would be.
   */
  conversionsRead(call: Instance): readonly Conversion[] {
    return this.#taken(call, this.decided(call)).map(({ conversion }) => conversion);
  }

  /**
   * The calls the annotations `reads`, decided by `call`, take carry into the `any` types asked
   * for, and whether the chain of reads they start has no end (the banner), which is asked before
   * following one.
   */
  followed(
    call: Instance,
    reads: readonly DecidedRead[],
  ): { readonly carried: readonly FunctionCall[]; readonly grows: boolean } {
    const first = this.#carriedBy(call, reads);
    const carried = first.map((each) => each.call);
    const visited = new Set<string>();
    const edges: ArgumentEdge[] = [];
    const pending = [...first];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const made = this.#edgesOf(next);
      edges.push(...made);
      if (made.length > 0 && growingAmong(edges).growing.length > 0) {
        return { carried, grows: true };
      }
      const key = instanceKey(this.#checker.typeKeys, next.call);
      if (!visited.has(key)) {
        visited.add(key);
        pending.push(...this.#carriedBy(next.call, this.decided(next.call)));
      }
    }
    return { carried, grows: false };
  }

  #carriedBy(reader: Instance, reads: readonly DecidedRead[]): readonly Carried[] {
    return this.#taken(reader, reads).flatMap(({ conversion, ...taken }) =>
      (witnessCallsPutIn(this.#checker, conversion) ?? []).flatMap(({ witness, calls }) =>
        calls.map((call) => ({ ...taken, call, isWitness: call === witness })),
      ),
    );
  }

  /** Each annotation `reads`, decided by `reader`, take, put into the `any` asked for. */
  #taken(reader: Instance, reads: readonly DecidedRead[]): readonly Taken[] {
    const checker = this.#checker;
    const readers = writtenReaders(checker);
    const own = new Set<OpenKey>(typeParametersOf(reader.function.typeParameters));
    return reads
      .filter(({ decided }) => decided.read === 'every')
      .flatMap(({ open, decided }) => {
        const { subject, target, asked } = decided;
        const read =
          target.kind === 'declaration' && subject.kind === 'nominal' ? subject : undefined;
        const asking = openKeysIn(open.asked)
          .filter((key): key is TypeBinder => own.has(key))
          .map((from) => ({ from, isWhole: asksWhole(open.asked, from) }));
        return annotationsTaken(readers, decided).flatMap(({ annotation, type }) => {
          const fit = checker.fitOf(type, asked);
          const conversions =
            fit === undefined ? [] : conversionsOf(checker, { from: type, into: asked, fit });
          return conversions.map((conversion) => ({
            conversion,
            annotation: annotation.type,
            read,
            asking,
          }));
        });
      });
  }

  /**
   * The edges `carried` makes: from each type parameter the type asked for names to those of the
   * call's function; and from each type parameter of the declaration read that the annotation
   * names, to those of each declaration the call's reads read in turn.
   */
  #edgesOf(carried: Carried): readonly ArgumentEdge[] {
    const { call, asking } = carried;
    const reaching = typeParametersOf(call.function.typeParameters);
    return [
      ...asking.flatMap(({ from, isWhole }) =>
        reaching.map((to) => ({ from, to, expanding: !isWhole })),
      ),
      ...this.#subjectEdges(carried),
    ];
  }

  #subjectEdges({ call, annotation, read, isWitness }: Carried): readonly ArgumentEdge[] {
    const own = new Set<OpenKey>(
      read === undefined ? [] : typeParametersOf(read.entity.declaration.typeParameters),
    );
    const named = openKeysIn(annotation).filter((key): key is TypeBinder => own.has(key));
    if (named.length === 0) {
      return [];
    }
    const reached = substitutionFor(call.function.typeParameters, call.typeArguments);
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
}

/**
 * Whether `asked`, a type a read asks for, names `parameter` only whole: as the type itself, or as
 * an argument of a trait of an `any` type in it, never inside a type built from it.
 */
function asksWhole(asked: Type, parameter: TypeBinder): boolean {
  if (asked.kind === 'parameter') {
    return asked.declaration === parameter;
  }
  const within = typeChildren(asked).filter((child) => openKeysIn(child).includes(parameter));
  if (asked.kind === 'union') {
    return within.every((member) => asksWhole(member, parameter));
  }
  return (
    asked.kind === 'any' &&
    within.every((child) => child.kind === 'parameter' && child.declaration === parameter)
  );
}

/** What tells one instance of a function from another: the function and its type arguments. */
export function instanceKey(
  typeKeys: CheckerContext['typeKeys'],
  { function: declaration, typeArguments }: Instance,
): string {
  return [typeKeys.identityOf(declaration), ...typeArguments.map(typeKeys.typeKey)].join(' ');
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
