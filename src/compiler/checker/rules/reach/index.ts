/**
 * What a generic function's code reaches (§8.1), as each of its instantiations will: the calls its
 * body and its defaults make, generic as checked, so the types in them may name the function's own
 * type parameters. The expansion rule judges a function by what it reaches
 * (constructs/declarations/expansion/functions.ts), and lowering closes the same calls per
 * instantiation (../../surface/calls/witness-closing/index.ts), so what one counts the other makes.
 *
 * - Every call a written call makes, at any depth through the witnesses it passes, a requirement
 *   call included (`callsMadeWith`): which function that runs is its caller's witness.
 * - The prelude calls each case of a wait is written through, at the case's types, from the
 *   `onAwait` it makes (../../surface/calls/wait-calls.ts).
 * - The calls the type entries of the types it makes run, which lowering's type table makes for
 *   each instantiation: a `dispose` that runs as code (§16) and the codec writing an instance's
 *   outcome (§17.4), for every value its code types, its signature's, and every type a call
 *   instantiates its callee at, at any depth of what such a value holds. Only a type naming the
 *   function's own type parameters is made anew per instantiation; any other is the same in all.
 *   One held type is one entry, however many values hold it.
 * - The calls computing the uses of aliases its types name (§4.6), wherever a type names one, held
 *   by a value or not: an instantiation closing the use runs its call, at the build, so a function
 *   computing `Grow<T>` from `Grow<Array<T>>` never stops instantiating, as one calling itself so.
 * - An instance a callee makes whose outcome no codec writes for the callee's own type parameters
 *   is encoded by the codec its instantiation finds, so the call giving the type arguments reaches
 *   it, as that call instantiates it: only a call whose type arguments name the function's own
 *   type parameters makes it anew per instantiation, so only such a call reads its callee's code.
 *   A callee leaves its caller the instances its own such calls leave it, at any depth, a cycle of
 *   callees closed together (foundation/structures/graphs/closed-sets.ts).
 */

import { wellKnown } from '../../../../foundation/language/well-known/index.ts';
import { closedSets } from '../../../../foundation/structures/graphs/closed-sets.ts';
import { type TypeParameters, typeParametersOf } from '../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { NodeOf } from '../../../syntax/tree/node.ts';
import type { Checker } from '../../check.ts';
import type { CheckerContext, CheckerNote } from '../../contexts/context.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import {
  callsMadeWith,
  instantiatingTypesOf,
  type ReachedCall,
} from '../../surface/calls/call-walks.ts';
import type { FunctionCall, ResolvedCall } from '../../surface/calls/resolved-call.ts';
import { waitCallsMade } from '../../surface/calls/wait-calls.ts';
import { codeParameters } from '../../surface/declared/parameters.ts';
import { conversionsPutBy } from '../../types/fitting/any-conversions.ts';
import { substitute } from '../../types/parts/substitution.ts';
import { substitutionFor } from '../../types/parts/substitution-building.ts';
import { mentionsAnyOf } from '../../types/parts/type-parts.ts';
import { handledView, heldTypes, typesHeld } from '../../types/properties/value-walk.ts';
import type { OpenKey, ParameterKey, Type } from '../../types/type/index.ts';
import { wellKnownArguments } from '../../types/type/well-known.ts';
import { caseTypesOf, reducibleUsesIn } from '../../types/written/matches/type-match.ts';
import { codeBodiesOf } from '../flow/function-code.ts';
import { callsPutIn } from './carried-witnesses.ts';

type ReachSeams = Pick<
  Checker,
  | 'bodyOf'
  | 'defaultsOf'
  | 'parametersOf'
  | 'contextParameterOf'
  | 'resultOf'
  | 'disposalOf'
  | 'json'
  | 'languageFunctions'
  | 'wellKnownType'
  | 'fieldsOf'
  | 'openSpreadOf'
  | 'variantsOf'
  | 'sharedValueOf'
  | 'externHeldOf'
  | 'typeKeys'
  | 'typeRules'
  | 'fitOf'
  | 'traitObjects'
  | 'computedAliases'
> &
  Pick<CheckerContext, 'typeMatches' | 'moduleOf' | 'resolveType' | 'isEndlessField'>;

/** A type a function's code makes, and the node making it. */
interface MadeType {
  readonly site: NodeOf<string>;
  readonly type: Type;
}

/** `reachedCalls` over `checker`'s entries, each function's an entry of its own. */
export function reachedCallsQuery(
  checker: ReachSeams & Pick<CheckerContext, 'entries'>,
): CheckerContext['reachedCalls'] {
  const left = closedSets<CheckerNote, FunctionDeclaration, FunctionCall, Type>(checker.entries, {
    name: 'instances left to callers',
    own: (callee) => unencodedBy(checker, callee, madeTypesOf(checker, callee)),
    identityOf: checker.typeKeys.identityOf,
    edgesOf: (callee) => passingCallsOf(checker, callee),
    targetOf: (call) => call.function,
    through: (caller, call, items) =>
      unencodedBy(checker, caller, instantiatedBy(checker, call, items)),
    keyOf: (type) => checker.typeKeys.typeKey(type),
  });
  const table = checker.entries.table({
    name: 'reached calls',
    compute: (declaration: FunctionDeclaration) => reachedCalls(checker, declaration, left),
  });
  return (declaration) => table.get(declaration);
}

/** Every call `declaration`'s code reaches, at the node making it, `left` each callee's instances. */
function reachedCalls(
  checker: ReachSeams,
  declaration: FunctionDeclaration,
  left: (callee: FunctionDeclaration) => readonly Type[],
): readonly ReachedCall[] {
  const own = ownParametersOf(declaration);
  const written = writtenCallsOf(checker, declaration);
  const made = [
    ...written.flatMap(({ site, call }) =>
      [...instantiatingTypesOf(call), ...leftBy(checker, call, own, left)].map((type) => ({
        site,
        type,
      })),
    ),
    ...typesMadeBy(checker, declaration),
  ];
  // One held type, however many nodes make it, is one entry: reached at the first node making it,
  // a call instantiating it before a value typed by it.
  const first = new Map<string, MadeType>();
  // A type naming none of the parameters holds none that does, so it is never walked.
  const anew = made.filter((each) => mentionsAnyOf(each.type, own));
  const computing = anew.flatMap(({ site, type }) =>
    computingCallsNamedIn(checker, type).map((call) => ({ site, call })),
  );
  for (const { site, type } of anew) {
    for (const held of heldTypes(checker, type)) {
      const key = checker.typeKeys.typeKey(held);
      if (!first.has(key) && mentionsAnyOf(held, own)) {
        first.set(key, { site, type: held });
      }
    }
  }
  const entries = [...first.values()].flatMap(({ type, site }) =>
    entryCallsOf(checker, type).flatMap((call) =>
      callsMadeWith(call).map((each) => ({ site, call: each })),
    ),
  );
  return [...written, ...entries, ...computing];
}

/** The types `declaration`'s code makes: each expression's its bodies type, and its signature's. */
function typesMadeBy(checker: ReachSeams, declaration: FunctionDeclaration): readonly MadeType[] {
  return [
    ...codeBodiesOf(checker, declaration).flatMap((body) => body.madeTypes()),
    ...codeParameters(
      checker.parametersOf(declaration),
      checker.contextParameterOf(declaration),
    ).map(({ node, type }) => ({ site: node, type })),
    { site: declaration.returnType ?? declaration.name, type: checker.resultOf(declaration) },
  ];
}

/** The calls `declaration`'s body and defaults make, through the witnesses they pass and waits. */
function writtenCallsOf(
  checker: ReachSeams,
  declaration: FunctionDeclaration,
): readonly ReachedCall[] {
  return writtenCallsIn(checker, codeBodiesOf(checker, declaration));
}

/** The calls `bodies` make, through the witnesses they pass and waits, each at the node making it. */
export function writtenCallsIn(
  checker: Parameters<typeof waitCallsMade>[0],
  bodies: readonly CheckedBody[],
): readonly ReachedCall[] {
  return bodies
    .flatMap((body) => body.madeCalls())
    .flatMap((recorded) =>
      [...callsMadeWith(recorded.call), ...waitCallsMade(checker, recorded)].map((call) => ({
        site: recorded.site,
        call,
      })),
    );
}

/**
 * The instances `call`'s callee leaves its caller to find the outcome codec of, as the call
 * instantiates them: only a call whose type arguments name the caller's `own` type parameters
 * makes them anew per instantiation.
 */
function leftBy(
  checker: ReachSeams,
  call: ResolvedCall,
  own: ReadonlySet<OpenKey>,
  left: (callee: FunctionDeclaration) => readonly Type[],
): readonly Type[] {
  return passesOn(call, own) ? instantiatedBy(checker, call, left(call.function)) : [];
}

/** Whether `call` calls a function whose type arguments name one of `own`, made anew per instance. */
function passesOn(call: ResolvedCall, own: ReadonlySet<OpenKey>): call is FunctionCall {
  return call.kind === 'function' && call.typeArguments.some((type) => mentionsAnyOf(type, own));
}

/**
 * The calls `declaration`'s code makes, through witnesses and waits, and those the witnesses its
 * values carry into an `any` make (§8.3), whose type arguments name its own type parameters:
 * those an instantiation makes anew, through which a callee leaves it what an instantiation alone
 * decides (foundation/structures/graphs/closed-sets.ts).
 */
export function passingCallsOf(
  checker: ReachSeams,
  declaration: FunctionDeclaration,
): readonly FunctionCall[] {
  const own = ownParametersOf(declaration);
  const carried = codeBodiesOf(checker, declaration)
    .flatMap((body) => conversionsPutBy(checker, body))
    .flatMap(({ conversion }) => callsPutIn(checker, conversion) ?? []);
  return [...writtenCallsOf(checker, declaration).map(({ call }) => call), ...carried].filter(
    (call) => passesOn(call, own),
  );
}

/** `types`, a callee's, as `call` instantiates them. */
function instantiatedBy(
  checker: ReachSeams,
  call: FunctionCall,
  types: readonly Type[],
): readonly Type[] {
  return types.map(instantiatedThrough(checker, call));
}

/** A type of a callee's as `call` instantiates it. */
function instantiatedThrough(
  checker: Pick<ReachSeams, 'typeRules'>,
  call: FunctionCall,
): (type: Type) => Type {
  const substitution = substitutionFor(call.function.typeParameters, call.typeArguments);
  return (type) => substitute(type, substitution, checker.typeRules);
}

/**
 * The instances among what `types` hold whose outcome no codec writes for `callee`'s own type
 * parameters: lowering finds an instance's codec where an instantiation makes its outcome known
 * (§17.4), so the code giving the type arguments reaches it.
 */
function unencodedBy(
  checker: ReachSeams,
  callee: FunctionDeclaration,
  types: readonly Type[],
): readonly Type[] {
  const parameters = ownParametersOf(callee);
  return types
    .flatMap((type) => heldTypes(checker, type))
    .filter((part) => {
      const outcome = outcomeOf(checker, part);
      return (
        outcome !== undefined &&
        mentionsAnyOf(outcome, parameters) &&
        checker.json.outcomeCodecOf(outcome) === undefined
      );
    });
}

/** The types `declaration`'s code makes: its values', its parameters' and its result's. */
export function madeTypesOf(
  checker: ReachSeams,
  declaration: FunctionDeclaration,
): readonly Type[] {
  return typesMadeBy(checker, declaration).map(({ type }) => type);
}

/** The type parameters `declaration` declares. */
export function ownParametersOf(declaration: {
  readonly typeParameters: TypeParameters;
}): ReadonlySet<ParameterKey> {
  return new Set<ParameterKey>(typeParametersOf(declaration.typeParameters));
}

/**
 * The calls computing the uses `type` names that no call has reduced yet (§4.6), each as its use
 * instantiates it: an instantiation closing `type` runs them at the build, wherever the use
 * stands, in a type argument, a function type or another use's arguments, in a field of a declared
 * type it names, and in a case of a type `match` use, any of which it may come to pick. Each use
 * once.
 */
function computingCallsNamedIn(checker: ReachSeams, type: Type): readonly ResolvedCall[] {
  const calls: ResolvedCall[] = [];
  const seen = new Set<string>();
  const view = handledView(checker);
  for (let pending = [type]; pending.length > 0; ) {
    // What code handling a value of it may come to hold, a declared type's fields as written
    // among it, each naming its uses wherever it writes one.
    const uses = pending
      .flatMap((each) => typesHeld(view, each))
      .flatMap((each) => reducibleUsesIn(each));
    pending = [];
    for (const use of uses) {
      const key = checker.typeKeys.typeKey(use);
      if (!seen.has(key)) {
        seen.add(key);
        const computing = checker.computedAliases.callOf(use);
        if (computing === undefined) {
          pending.push(...caseTypesOf(checker, use));
        } else {
          calls.push(computing);
        }
      }
    }
  }
  return calls;
}

/**
 * The calls the type entries of a held `type` run: a `dispose` run as code (§16), and the codec
 * writing an instance's outcome for its host (§17.3).
 */
function entryCallsOf(checker: ReachSeams, type: Type): readonly ResolvedCall[] {
  if (type.kind !== 'nominal') {
    return [];
  }
  const outcome = outcomeOf(checker, type);
  const codec = outcome === undefined ? undefined : checker.json.outcomeCodecOf(outcome);
  const { kind } = type.entity.declaration;
  const disposed = kind === 'SharedStructDeclaration' || kind === 'ExternStructDeclaration';
  const disposal = disposed ? checker.disposalOf(type) : undefined;
  return [
    ...(disposal?.kind === 'function' ? [disposal.call] : []),
    ...(codec === undefined ? [] : [codec]),
  ];
}

/** The outcome of an instance of `type`, an `Instance<T>`'s `T`; undefined for another type. */
function outcomeOf(checker: ReachSeams, type: Type): Type | undefined {
  return wellKnownArguments(checker, wellKnown.instance, type)?.[0];
}
