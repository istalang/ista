/**
 * Whether a type is exactly a pattern holding variables, each variable bound to what stands in its
 * place: the one unifier of equality while inferring (§8.1: an invariant position, `&`, a spread's
 * items, a pack, a witness; ../../inference/system/relating/equal.ts) and of the `exactly`
 * relation (§4.6; ../../../resolution/meets/relations.ts). What the two differ in is theirs to say
 * (`ExactMatching`).
 *
 * - Either side may hold the variables: a variable either side is takes the other side, and a side
 *   holding none is matched as the type.
 * - A union matches as its members do, whatever order either is written in (B126). Those holding
 *   no variable are among the type's members. One member holding variables takes what is left, as
 *   one union. Of several, each built of others takes the one member left it could be, a variable
 *   standing whole then what is left over: where the members pair several ways, or several
 *   variables stand whole, nothing tells them apart (`severalWays`), and where no way pairs them
 *   they don't match. A member no part is left for is the asker's to judge (`nothingLeft`).
 * - An `any` type's trait bounds are a set (§8.3), paired as a union's members are.
 * - A recursive type is matched as what it unfolds to, on either side, a pair met again holding
 *   (../../identity/unfolding-pairs.ts); a variable is bound to one as written, never to its
 *   unfolding (§4.6).
 * - A function type's words, mark and sendability are part of it; a pack takes the other's
 *   remaining parameters as a call's inference binds one, two packs with parameters before them
 *   aligning only once known.
 * - The error type matches anything and binds nothing, noted for the variables it met.
 */

import { unionOf } from '../../algebra/index.ts';
import { sameNormalForm } from '../../identity/identity.ts';
import type { UnfoldingPairs } from '../../identity/unfolding-pairs.ts';
import { openKeysIn } from '../../parts/type-parts.ts';
import { partitionMembers, remainingMembers } from '../../parts/union-partition.ts';
import {
  type Answer,
  answerFor,
  everyAnswer,
  isYes,
  mayHold,
  noAnswer,
  pendingAnswer,
  yesAnswer,
} from '../../type/answers.ts';
import { wordsWithin } from '../../type/functions/passing.ts';
import type { AnyType, FunctionType, OpenKey, TraitBound, Type } from '../../type/index.ts';
import { membersOf, openKeyOf } from '../../type/index.ts';
import type { TypeRules } from '../../type/type-rules.ts';
import {
  pairedParts,
  pairedTraitBound,
  pairsByHead,
  patternPairs,
  type TypePair,
} from './paired-parts.ts';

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
function everyPair(pairs: readonly TypePair[] | undefined, matching: ExactMatching): Answer {
  return pairs === undefined
    ? noAnswer
    : everyAnswer(pairs, ({ first, second }) => exactly(first, second, matching));
}

/** The variable being found `type` is, standing whole. */
function variableOf(type: Type, { isVariable }: ExactMatching): OpenKey | undefined {
  const key = openKeyOf(type);
  return key !== undefined && isVariable(key) ? key : undefined;
}

function holdsVariable(type: Type, { isVariable }: ExactMatching): boolean {
  return openKeysIn(type).some(isVariable);
}

/**
 * Two function types: their words, then their parts as a pattern's pair with its subject's
 * (`patternPairs`), a pack bound to the other's remaining parameters.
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
  const pairs = patternPairs(pattern, type, pairedParts);
  if (pairs === 'waits') {
    return pendingAnswer;
  }
  return everyPair(pairs === 'differs' ? undefined : pairs, matching);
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
  const pairing = onlyPairing(built, left, sameHead, (member, other) =>
    matching.probed(() => exactly(member, other, matching)),
  );
  if (typeof pairing === 'string') {
    return pairing === 'none' ? noAnswer : matching.severalWays(type);
  }
  const all = (pairs: Pairs<Type>) =>
    everyAnswer(pairs, ([member, other]) => exactly(member, other, matching));
  const rest = left.filter((each) => !pairing.some(([, other]) => other === each));
  const [taking, ...unsplit] = whole;
  if (rest.length === 0) {
    return taking === undefined || isYes(matching.nothingLeft)
      ? all(pairing)
      : matching.nothingLeft;
  }
  if (taking === undefined) {
    return noAnswer;
  }
  return unsplit.length > 0
    ? matching.severalWays(type)
    : all([...pairing, [taking, unionOf(rest, matching.rules)]]);
}

/**
 * Two `any` types' trait bounds, a set each (the banner): as many, paired as a union's members
 * are, since a meet of `any` types may hold one trait at several instantiations.
 */
function exactlyTraitBounds(pattern: AnyType, type: AnyType, matching: ExactMatching): Answer {
  if (type.traitBounds.length !== pattern.traitBounds.length) {
    return noAnswer;
  }
  const paired = (bound: TraitBound, other: TraitBound) =>
    everyPair(pairedTraitBound(bound, other), matching);
  const pairing = onlyPairing(
    pattern.traitBounds,
    type.traitBounds,
    (bound, other) => bound.trait === other.trait,
    (bound, other) => matching.probed(() => paired(bound, other)),
  );
  if (typeof pairing === 'string') {
    return pairing === 'none' ? noAnswer : matching.severalWays(type);
  }
  return everyAnswer(pairing, ([bound, other]) => paired(bound, other));
}

/**
 * Whether `member`, built of other types, and `other` may pair at all, by their heads alone: two
 * that pair part by part are of one kind, two nominal types of one declaration; any other may be
 * anything yet.
 */
function sameHead(member: Type, other: Type): boolean {
  if (!(pairsByHead(member) && pairsByHead(other))) {
    return true;
  }
  return member.kind === 'nominal' && other.kind === 'nominal'
    ? member.entity === other.entity
    : member.kind === other.kind;
}

/** Members of a pattern, or trait bounds, each with the one of the type it takes. */
type Pairs<Item> = readonly (readonly [Item, Item])[];

/**
 * The one way each of `members` pairs with a candidate of its own: one `alike` it, and where
 * several are, one `probe`, asked once of each such pair with nothing bound, doesn't refuse; or
 * that there are several ways, or none. No way is searched
 * for by trying them: a member with one candidate left takes it, which leaves the others one
 * fewer, and where a way exists but every member left has two candidates or more, another does
 * too (swap along the members' second choices). So neither side's order decides, and a wide union
 * costs its pairs, not its orderings.
 */
function onlyPairing<Item>(
  members: readonly Item[],
  candidates: readonly Item[],
  alike: (member: Item, candidate: Item) => boolean,
  probe: (member: Item, candidate: Item) => Answer,
): Pairs<Item> | 'several' | 'none' {
  const choices = members.map((member) => {
    const looking = candidates.filter((other) => alike(member, other));
    // One candidate of its look is matched once, where it is taken: probing it too would match
    // every level of a nested union twice.
    return new Set(
      looking.length < 2
        ? looking
        : looking.filter((other) => mayHold(probe(member, other), 'holds')),
    );
  });
  if (!pairsEach(choices)) {
    return 'none';
  }
  const taken = new Map<number, Item>();
  for (;;) {
    const forced = choices.findIndex((left, index) => !taken.has(index) && left.size === 1);
    if (forced === -1) {
      break;
    }
    const [candidate] = choices[forced] as Set<Item>;
    taken.set(forced, candidate as Item);
    for (const [index, left] of choices.entries()) {
      if (index !== forced) {
        left.delete(candidate as Item);
      }
    }
  }
  return taken.size === members.length
    ? members.map((member, index) => [member, taken.get(index) as Item] as const)
    : 'several';
}

/** Whether each member can take a candidate among its `choices`, no candidate twice (Kuhn's). */
function pairsEach<Item>(choices: readonly ReadonlySet<Item>[]): boolean {
  const holder = new Map<Item, number>();
  const place = (member: number, seen: Set<Item>): boolean => {
    for (const candidate of choices[member] ?? []) {
      if (!seen.has(candidate)) {
        seen.add(candidate);
        const held = holder.get(candidate);
        if (held === undefined || place(held, seen)) {
          holder.set(candidate, member);
          return true;
        }
      }
    }
    return false;
  };
  return choices.every((_, member) => place(member, new Set()));
}
