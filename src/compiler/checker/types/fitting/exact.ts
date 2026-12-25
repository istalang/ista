/**
 * Whether a type is exactly a pattern holding variables, each variable bound to what stands in its
 * place: the one unifier of equality while inferring (§8.1: an invariant position, `&`, a spread's
 * items, a pack, a witness; inference/system/relating/equal.ts) and of the `exactly` relation
 * (§4.6; resolution/meets/relations.ts). What the two differ in is theirs to say (`ExactMatching`).
 *
 * - Either side may hold the variables: a variable either side is takes the other side, and a side
 *   holding none is matched as the type.
 * - A union matches as its members do, whatever order either is written in (B126). Those holding
 *   no variable are among the type's members. One member holding variables takes what is left, as
 *   one union. Of several, each built of others takes the one member left it could be, or of
 *   several the one it surely is, a variable standing whole then what is left over: where the
 *   members pair several ways, or several variables stand whole, nothing tells them apart
 *   (`severalWays`), and where no way pairs them they don't match. A member no part is left for is
 *   the asker's to judge (`nothingLeft`).
 * - An `any` type's trait bounds are a set (§8.3), paired as a union's members are.
 * - A recursive type is matched as what it unfolds to, on either side, a pair met again holding
 *   (../identity/unfolding-pairs.ts); a variable is bound to one as written, never to its unfolding
 *   (§4.6).
 * - A function type's words, mark and sendability are part of it; a pack takes the other's
 *   remaining parameters as a call's inference binds one, two packs with parameters before them
 *   aligning only once known.
 * - The error type matches anything and binds nothing, noted for the variables it met.
 */

import { unionOf } from '../algebra/index.ts';
import { sameNormalForm } from '../identity/identity.ts';
import type { UnfoldingPairs } from '../identity/unfolding-pairs.ts';
import { openKeysIn } from '../parts/type-parts.ts';
import { partitionMembers, remainingMembers } from '../parts/union-partition.ts';
import {
  type Answer,
  answerFor,
  budgetReadingOf,
  everyAnswer,
  mayHold,
  noAnswer,
  pendingAnswer,
  yesAnswer,
} from '../type/answers.ts';
import { wordsWithin } from '../type/functions/passing.ts';
import type { AnyType, FunctionType, OpenKey, TraitBound, Type } from '../type/index.ts';
import { membersOf } from '../type/index.ts';
import type { TypeRules } from '../type/type-rules.ts';
import {
  matchFunctionParts,
  pairedParts,
  pairedTraitBound,
  pairsByHead,
} from './fit/paired-parts.ts';

/** What exact matching asks of the inference or the question it serves. */
export interface ExactMatching {
  /** The program's rules, which build the union a member takes of what is left. */
  readonly rules: TypeRules;
  readonly unfolding: UnfoldingPairs;
  /** Whether `key` is a variable being found. */
  readonly isVariable: (key: OpenKey) => boolean;
  /** Binds `variable` to `type`, or finds it bound to it already. */
  readonly bind: (variable: OpenKey, type: Type) => Answer;
  /** Notes the variables `pattern` mentions, the error type standing where it does. */
  readonly meetError: (pattern: Type) => void;
  /**
   * What two types that aren't matched part by part answer as they are: those holding no variable,
   * and one that tells nothing; undefined where their parts say.
   */
  readonly same: (pattern: Type, type: Type) => Answer | undefined;
  /**
   * What a pattern, no variable itself, and a type answer where one stands for what types not known
   * yet make it, `exactly` relating a part of the pattern to the type; undefined where they are
   * matched now.
   */
  readonly waits: (
    pattern: Type,
    type: Type,
    exactly: (part: Type) => Answer,
  ) => Answer | undefined;
  /** What `probe` answers, whatever it bound undone. */
  readonly probed: (probe: () => Answer) => Answer;
  /** What a member holding variables answers where the type's members leave it none. */
  readonly nothingLeft: Answer;
  /** What members of `type` that pair several ways with the pattern's answer. */
  readonly severalWays: (type: Type) => Answer;
}

/** Whether `type` is exactly `pattern`, binding the variables either holds (the banner). */
export function exactly(pattern: Type, type: Type, matching: ExactMatching): Answer {
  if (type.kind === 'error' || pattern.kind === 'error') {
    matching.meetError(type.kind === 'error' ? pattern : type);
    return yesAnswer;
  }
  const same = matching.same(pattern, type);
  if (same !== undefined) {
    return same;
  }
  if (!holdsVariable(pattern, matching) && holdsVariable(type, matching)) {
    return exactly(type, pattern, matching);
  }
  const variable = variableOf(pattern, matching);
  const given = variableOf(type, matching);
  if (variable !== undefined) {
    // A variable is itself, which binds nothing.
    return given === variable ? yesAnswer : matching.bind(variable, type);
  }
  if (given !== undefined) {
    return matching.bind(given, pattern);
  }
  return exactlyBuilt(pattern, type, matching);
}

/** Whether `type` is exactly `pattern`, neither a variable being found. */
function exactlyBuilt(pattern: Type, type: Type, matching: ExactMatching): Answer {
  const each = (first: Type, second: Type) => exactly(first, second, matching);
  if (pattern.kind === 'recursive' || type.kind === 'recursive') {
    return matching.unfolding.relate(pattern, type, yesAnswer, each);
  }
  const waiting = matching.waits(pattern, type, (part) => each(part, type));
  if (waiting !== undefined) {
    return waiting;
  }
  switch (pattern.kind) {
    case 'union':
      return exactlyUnion(pattern.members, type, matching);
    case 'function':
      return type.kind === 'function' ? exactlyFunction(pattern, type, matching) : noAnswer;
    case 'any':
      return type.kind === 'any' ? exactlyTraitBounds(pattern, type, matching) : noAnswer;
    default:
      return pairsByHead(pattern)
        ? everyPair(pairedParts(pattern, type), matching)
        : answerFor(sameNormalForm(pattern, type));
  }
}

/** Whether each pair's second is exactly its first; no where nothing pairs them. */
function everyPair(
  pairs: readonly { readonly first: Type; readonly second: Type }[] | undefined,
  matching: ExactMatching,
): Answer {
  return pairs === undefined
    ? noAnswer
    : everyAnswer(pairs, ({ first, second }) => exactly(first, second, matching));
}

/** The variable being found `type` is, standing whole. */
function variableOf(type: Type, { isVariable }: ExactMatching): OpenKey | undefined {
  const key = openKeyOf(type);
  return key !== undefined && isVariable(key) ? key : undefined;
}

function openKeyOf(type: Type): OpenKey | undefined {
  if (type.kind === 'variable') {
    return type.variable;
  }
  return type.kind === 'parameter' ? type.declaration : undefined;
}

function holdsVariable(type: Type, { isVariable }: ExactMatching): boolean {
  return openKeysIn(type).some(isVariable);
}

/**
 * Two function types: their words, then their parts as `matchFunctionParts` aligns them, a pack
 * bound to the other's remaining parameters. Each part's answer is kept, so one not yet decided
 * stays so.
 */
function exactlyFunction(
  pattern: FunctionType,
  type: FunctionType,
  matching: ExactMatching,
): Answer {
  if (
    !(
      wordsWithin(pattern.parameters, type.parameters) &&
      wordsWithin(type.parameters, pattern.parameters)
    )
  ) {
    return noAnswer;
  }
  const answers: Answer[] = [];
  const aligned = matchFunctionParts(
    pattern,
    type,
    ({ first, second }) => {
      const answer = exactly(first, second, matching);
      answers.push(answer);
      return mayHold(answer, budgetReadingOf(matching.rules));
    },
    'bindPack',
  );
  if (aligned === 'waits') {
    return pendingAnswer;
  }
  return aligned === 'aligned' ? everyAnswer(answers, (answer) => answer) : noAnswer;
}

/** A union pattern's `members` against `type`, as the banner says. */
function exactlyUnion(members: readonly Type[], type: Type, matching: ExactMatching): Answer {
  const { open, fixed } = partitionMembers(members, matching.isVariable);
  const given = membersOf(type);
  if (remainingMembers(fixed, given).length > 0) {
    return noAnswer;
  }
  const left = remainingMembers(given, fixed);
  const [only, ...others] = open;
  if (only === undefined) {
    return answerFor(left.length === 0);
  }
  if (left.length === 0) {
    return matching.nothingLeft;
  }
  if (others.length === 0) {
    return exactly(only, unionOf(left, matching.rules), matching);
  }
  const whole = open.filter((member) => variableOf(member, matching) !== undefined);
  const built = open.filter((member) => !whole.includes(member));
  const pairing = surestPairing(built, left, (member, other) =>
    matching.probed(() => exactly(member, other, matching)),
  );
  if (pairing === 'none') {
    return noAnswer;
  }
  const rest =
    pairing === 'several'
      ? left
      : left.filter((each) => !pairing.some(([, other]) => other === each));
  const [taking, ...unsplit] = whole;
  if (pairing === 'several' || (unsplit.length > 0 && rest.length > 0)) {
    return matching.severalWays(type);
  }
  if (rest.length > 0 && taking === undefined) {
    return noAnswer;
  }
  if (rest.length === 0 && taking !== undefined && matching.nothingLeft.kind !== 'yes') {
    return matching.nothingLeft;
  }
  const taken: readonly (readonly [Type, Type])[] =
    taking === undefined || rest.length === 0 ? [] : [[taking, unionOf(rest, matching.rules)]];
  return everyAnswer([...pairing, ...taken], ([member, other]) => exactly(member, other, matching));
}

/**
 * Each of `members` paired with one of `candidates`, as `probe` answers of a pair with nothing
 * bound: the one way they could pair; where they could several ways, the one way they surely do,
 * as a subject not known yet leaves a member it might be beside the one it is.
 */
function surestPairing<Member, Candidate>(
  members: readonly Member[],
  candidates: readonly Candidate[],
  probe: (member: Member, candidate: Candidate) => Answer,
): readonly (readonly [Member, Candidate])[] | 'several' | 'none' {
  const could = onlyPairing(
    members,
    candidates,
    (member, other) => probe(member, other).kind !== 'no',
  );
  if (could !== 'several') {
    return could;
  }
  const sure = onlyPairing(
    members,
    candidates,
    (member, other) => probe(member, other).kind === 'yes',
  );
  return sure === 'none' ? 'several' : sure;
}

/**
 * Each of `members` paired with one of `candidates` it `mayPair` with, no candidate twice: the one
 * way there is, or that there are several, or none. Tried member by member, stopping at the second
 * found, so neither side's order decides.
 */
function onlyPairing<Member, Candidate>(
  members: readonly Member[],
  candidates: readonly Candidate[],
  mayPair: (member: Member, candidate: Candidate) => boolean,
): readonly (readonly [Member, Candidate])[] | 'several' | 'none' {
  const found: (readonly (readonly [Member, Candidate])[])[] = [];
  const pairFrom = (
    index: number,
    left: readonly Candidate[],
    pairs: readonly (readonly [Member, Candidate])[],
  ) => {
    const member = members[index];
    if (member === undefined) {
      found.push(pairs);
      return;
    }
    for (const other of left) {
      if (found.length < 2 && mayPair(member, other)) {
        const rest = left.filter((each) => each !== other);
        pairFrom(index + 1, rest, [...pairs, [member, other]]);
      }
    }
  };
  pairFrom(0, candidates, []);
  const [only, another] = found;
  if (only === undefined) {
    return 'none';
  }
  return another === undefined ? only : 'several';
}

/** Two `any` types' trait bounds, a set each (the banner): as many, paired the one way they could be. */
function exactlyTraitBounds(pattern: AnyType, type: AnyType, matching: ExactMatching): Answer {
  if (type.traitBounds.length !== pattern.traitBounds.length) {
    return noAnswer;
  }
  const pairing = surestPairing<TraitBound, TraitBound>(
    pattern.traitBounds,
    type.traitBounds,
    (bound, other) => matching.probed(() => everyPair(pairedTraitBound(bound, other), matching)),
  );
  if (pairing === 'none') {
    return noAnswer;
  }
  return pairing === 'several'
    ? matching.severalWays(type)
    : everyAnswer(pairing, ([bound, other]) => everyPair(pairedTraitBound(bound, other), matching));
}
