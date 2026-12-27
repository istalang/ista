/**
 * The edges a step of a chain of instances makes (instance-chains.ts), which say whether the
 * chain has an end; a chain keeps them as a set (chain-edges.ts).
 *
 * - **The nodes are type parameters**, as the expansion rule's are (../edges.ts): those of the
 *   annotated declarations read and of the functions instantiated. An edge leads from a parameter
 *   a conversion's written types name to the parameters of the function its witness instantiates,
 *   and of the declaration that reads next.
 * - **An edge is whole only where that is read off what is written:** the witness taking the
 *   value as its receiver, its type parameters standing for the value's type arguments
 *   (`#receiverArguments`); the value's type being a type parameter itself, whose witnesses take
 *   parts of its argument; and the subject a witness reads naming the next declaration with the
 *   parameter itself, or being the parameter. Anything else that may carry a parameter on, a
 *   witness's own witnesses, a receiver taking an argument apart, a computed type, is an expanding
 *   edge: what it keeps of the argument isn't written, and taking it as growing only refuses.
 * - **The type asked for grows a chain too:** `shows<X>` reading `annotations<any(Shows<Array<X>>),
 *   Marked>()` instantiates `shows<Array<X>>`, whatever `Marked` carries. So a parameter the type
 *   asked for names leads to those of each witness carried: whole where it is a trait's argument
 *   as written, `Counts<X>`, which a witness takes as it is or in part, so one instance reads
 *   itself; expanding where the argument is built from it.
 */

import { type TypeBinder, typeParametersOf } from '../../../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import type { FunctionCall } from '../../../../surface/calls/resolved-call.ts';
import type { AnnotationQuery } from '../../../../surface/declared/annotations/annotation-queries.ts';
import { type Substitution, substitute } from '../../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../../types/parts/substitution-building.ts';
import { openKeysIn } from '../../../../types/parts/type-parts.ts';
import type { OpenKey, Type } from '../../../../types/type/index.ts';
import { type ArgumentEdge, argumentEdges } from '../edges.ts';
import type { Written } from './left-conversions.ts';
import { argumentsRead, namesWhole } from './written-arguments.ts';

/** A call a value carries into an `any`: a witness's, or one a witness makes of its own. */
export interface CarriedCall {
  readonly call: FunctionCall;
  /** Whether the call is the witness itself, taking the value as its receiver. */
  readonly isWitness: boolean;
}

/** A value put into an `any`, as the code an instantiation decided it in writes its types. */
export interface Stepped {
  /** The type asked for as written where an instantiation decided it; none where code wrote it. */
  readonly asking: Written | undefined;
  /**
   * The value's type as written, wherever an instantiation decided it: several for a value a read
   * out of an `any` finds, written where each value it may be was put in.
   */
  readonly members: readonly Written[];
}

/** The edges each step of a chain makes (the banner). */
export class StepEdges {
  readonly #checker: CheckerContext;
  readonly #reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[];

  /** `reads` gives each function's reads, closed over the calls it makes (decided-reads.ts). */
  constructor(
    checker: CheckerContext,
    reads: (declaration: FunctionDeclaration) => readonly AnnotationQuery[],
  ) {
    this.#checker = checker;
    this.#reads = reads;
  }

  /**
   * The edges `carried` makes of `value`, which carries it: from each type parameter the type
   * asked for names; and from each the value's type names, as each of `members` writes it.
   */
  of(carried: CarriedCall, value: Stepped): readonly ArgumentEdge[] {
    const { asking, members } = value;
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

/** The type parameters among `names` that `type` names. */
function namedIn(type: Type, names: ReadonlySet<OpenKey>): readonly TypeBinder[] {
  return openKeysIn(type).filter((key): key is TypeBinder => names.has(key));
}
