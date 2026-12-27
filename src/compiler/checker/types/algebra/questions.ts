/**
 * The algebra's questions (proposal 21, Rule 1), each one of emptiness: whether a type is empty,
 * below another, equivalent to it, disjoint from it; and the tables a checker keeps their answers
 * in.
 *
 * - A question's answer is kept in the tables a checker registers when it is built
 *   (`algebraTables`), whose entries log what they read, so a later revision takes an answer over
 *   only where every read still answers alike; a question reached again while it runs, through the
 *   seam, answers `pendingAnswer`. Asked with rules no checker registered (a unit test's), a
 *   question is asked afresh each time.
 * - The answers are found by what a question reads of its rules (`algebraMembers`), not by the
 *   rules object: a fit's and an inference's rules are copies of the checker's, made for each
 *   match, and asked the checker's questions; rules judging a member their own way (a record's
 *   traits) share none of its answers. Keyed by the object, every copy asked afresh: whether a
 *   struct holds no value, once for each use of one.
 * - Cheap checks come first (design 3.5): one key is one type; atoms of two components share no
 *   value, and one never empty is below none of the other's; two types of one value each
 *   (`holdsOneValueByForm`) of two keys share none.
 */

import type { TableOptions } from '../../../../foundation/structures/memo/entries/entry.ts';
import type { EntryTable } from '../../../../foundation/structures/memo/entries/index.ts';
import { typeKeys } from '../identity/type-keys/index.ts';
import {
  type Answer,
  everyAnswer,
  mustHold,
  noAnswer,
  pendingAnswer,
  yesAnswer,
} from '../type/answers.ts';
import type { FormVariance } from '../type/form-variance.ts';
import type { Type } from '../type/index.ts';
import { isPrimitive } from '../type/primitives.ts';
import type { NominalParts } from '../type/type-rules.ts';
import { type AlgebraRules, algebraMembers } from './algebra-rules.ts';
import { related } from './emptiness/components.ts';
import { type Clause, componentOf } from './emptiness/descriptors.ts';
import { emptinessQuestion } from './emptiness/emptiness.ts';
import { clauseKey } from './keys.ts';

/** How a checker makes an entries table (foundation/structures/memo/entries/). */
export type TableFactory = <Key, Value, Context>(
  options: TableOptions<Key, Value, Context>,
) => Pick<EntryTable<unknown, Key, Value, Context>, 'get'>;

/** A checker's rules as registered, and the table keeping the answers of questions asked with them. */
interface Registered {
  readonly rules: AlgebraRules;
  readonly answers: Pick<EntryTable<unknown, string, Answer, Clause>, 'get'>;
}

/** The registered rules by one member they read, the others compared where it is found. */
const registered = new WeakMap<AlgebraRules['partsOf'], Registered>();

/**
 * Registers the tables keeping the answers of questions asked with `rules`, made by `table`, the
 * checker's own: called once, when the checker is built, so a revision taking over an entry that
 * read one finds it by name before any question is asked.
 */
export function algebraTables(rules: AlgebraRules, table: TableFactory): void {
  registered.set(rules.partsOf, {
    rules,
    answers: table<string, Answer, Clause>({
      name: 'algebra emptiness',
      compute: (_key, { pos, neg }) => emptinessQuestion(pos, neg, rules),
      cyclic: { standIn: () => pendingAnswer },
    }),
  });
}

/** The answers kept for questions asked with `rules`: those of rules reading the same members. */
function answersOf(rules: AlgebraRules): Registered['answers'] | undefined {
  const found = registered.get(rules.partsOf);
  return found !== undefined && algebraMembers.every((each) => found.rules[each] === rules[each])
    ? found.answers
    : undefined;
}

/** Whether no value is of every type of `pos` and of no type of `neg`, kept where registered. */
export function emptyTogether(
  pos: readonly Type[],
  neg: readonly Type[],
  rules: AlgebraRules,
): Answer {
  const answers = answersOf(rules);
  return answers === undefined
    ? emptinessQuestion(pos, neg, rules)
    : answers.get(clauseKey(pos, neg), { pos, neg });
}

/** Whether `type` holds no value, for every instantiation of its type parameters (Rule 1). */
export function isEmpty(type: Type, rules: AlgebraRules): Answer {
  return emptyTogether([type], [], rules);
}

/** Whether `type` surely holds no value (`isEmpty`), as `Never` or a tuple with a part of none. */
export function holdsNoValue(type: Type, rules: AlgebraRules): boolean {
  return mustHold(isEmpty(type, rules), 'fails');
}

/**
 * Whether every value of `lower` is a value of `upper`: `lower - upper` is empty. The error type,
 * explained already, is below and above everything.
 */
export function isBelow(lower: Type, upper: Type, rules: AlgebraRules): Answer {
  if (
    typeKeys.typeKey(lower) === typeKeys.typeKey(upper) ||
    lower.kind === 'error' ||
    upper.kind === 'error' ||
    isPrimitive(lower, 'Never')
  ) {
    return yesAnswer;
  }
  return surelyApart(lower, upper) ? noAnswer : emptyTogether([lower], [upper], rules);
}

/**
 * Whether `first` and `second`, of different keys, each hold one value by their forms: never the
 * same one.
 */
function oneValueEach(first: Type, second: Type): boolean {
  return holdsOneValueByForm(first) && holdsOneValueByForm(second);
}

/** Whether `first` and `second` hold the same values: each below the other, the keys first. */
export function equivalent(first: Type, second: Type, rules: AlgebraRules): Answer {
  if (typeKeys.typeKey(first) === typeKeys.typeKey(second)) {
    return yesAnswer;
  }
  return everyAnswer([false, true], (back) =>
    back ? isBelow(second, first, rules) : isBelow(first, second, rules),
  );
}

/** Whether `lower` relates to `upper` at a position of `variance` (../type/form-variance.ts). */
export function relatedAt(
  variance: FormVariance,
  lower: Type,
  upper: Type,
  rules: AlgebraRules,
): Answer {
  return related((pos, neg) => emptyTogether(pos, neg, rules), variance, [lower], upper);
}

/** Whether no value is a value of both `first` and `second`. */
export function areDisjoint(first: Type, second: Type, rules: AlgebraRules): Answer {
  if (typeKeys.typeKey(first) !== typeKeys.typeKey(second) && oneValueEach(first, second)) {
    return yesAnswer;
  }
  return apartComponents(first, second) ? yesAnswer : emptyTogether([first, second], [], rules);
}

/** Whether two atoms are of components that hold no value together (emptiness/descriptors.ts). */
function apartComponents(first: Type, second: Type): boolean {
  const one = componentOf(first);
  const other = componentOf(second);
  return one !== undefined && other !== undefined && one !== other;
}

/**
 * Whether `lower`, of another key, is surely not below `upper` by their forms alone: each of one
 * value, or apart, `lower` never empty. A tuple, anonymous struct or nominal type may be empty
 * (Rule 8), and an empty type is below all.
 */
function surelyApart(lower: Type, upper: Type): boolean {
  if (oneValueEach(lower, upper)) {
    return true;
  }
  const neverEmpty =
    (lower.kind === 'primitive' && lower.name !== 'Never') ||
    lower.kind === 'literal' ||
    lower.kind === 'function';
  return neverEmpty && apartComponents(lower, upper);
}

/**
 * Whether `type` holds one value: it is not empty and its values are all equal, named by its type.
 * A literal, `None`, `Unit`, and a product whose every part holds one: a tuple, an anonymous
 * struct, a struct (a shared struct's value is a handle, one of many), an enum of one variant. Two
 * such types of different keys share no value and hold no other's. A type reached again inside its
 * own parts, not beside itself, holds more than one, or none.
 */
export function holdsOneValue(type: Type, rules: Pick<AlgebraRules, 'partsOf'>): boolean {
  const reached = new Set<string>();
  const ofDeclared = (leaf: Type): boolean => {
    const key = typeKeys.typeKey(leaf);
    if (
      leaf.kind !== 'nominal' ||
      leaf.entity.declaration.kind === 'SharedStructDeclaration' ||
      reached.has(key)
    ) {
      return false;
    }
    reached.add(key);
    const holds = productFields(rules.partsOf(leaf))?.every((field) =>
      holdsOneValueAs(field, ofDeclared),
    );
    reached.delete(key);
    return holds === true;
  };
  return holdsOneValueAs(type, ofDeclared);
}

/** The fields of a nominal type's values where it is one product: a struct's, or one variant's. */
function productFields(parts: NominalParts): readonly Type[] | undefined {
  if (parts.kind === 'fields') {
    return parts.fields;
  }
  const [only, ...others] = parts.kind === 'variants' ? parts.variants : [];
  return others.length === 0 ? only?.fields : undefined;
}

/**
 * Whether `type` holds one value by its form alone, reading no declaration, as building a union may
 * not: a literal, `None`, `Unit`, or a tuple or anonymous struct of these. Two such types of
 * different keys share no value and hold no other's.
 */
export function holdsOneValueByForm(type: Type): boolean {
  return holdsOneValueAs(type, () => false);
}

/**
 * Whether `type` holds one value, as `holdsOneValueByForm` says, a type no form tells deciding by
 * `ofLeaf`.
 */
function holdsOneValueAs(type: Type, ofLeaf: (leaf: Type) => boolean): boolean {
  switch (type.kind) {
    case 'literal':
      return true;
    case 'primitive':
      return type.name === 'None' || type.name === 'Unit';
    case 'tuple':
      return type.elements.every((element) => holdsOneValueAs(element, ofLeaf));
    case 'anonymous':
      return type.fields.every((field) => holdsOneValueAs(field.type, ofLeaf));
    default:
      return ofLeaf(type);
  }
}
