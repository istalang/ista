/**
 * The type expected where a cursor writes a value (§4.2, §11.3): it ranks what fits first, and it
 * alone admits bare variants, those of the enum expected.
 *
 * - The checker stays the one home of expectations: a place read from the placeholder parse
 *   (placeholder/index.ts) expects what the checker of that parse (placeholder/check.ts) expects of
 *   the placeholder name. So a field's value, an annotated declaration, a `return`, a comparison,
 *   an element or a spread each expect what the language says, with no rule repeated here. A name
 *   the program's tree holds where the cursor writes one is asked of that tree, the placeholder's
 *   parse where it is the tree as it stands (placeholder/parse.ts), and the program's own checker
 *   answers for it, unchecked again: also for a contextual word written as a name, whose place is
 *   read with the placeholder but whose value is the name the tree holds.
 * - A place is asked once per request, however many providers ask (memoized by the place).
 */

import type { Entity } from '../../../compiler/binder/entities/index.ts';
import { boundTypeEntity } from '../../../compiler/binder/entities/types.ts';
import type { Checker } from '../../../compiler/checker/check.ts';
import type { VariantMember } from '../../../compiler/checker/surface/declared/checked-layout.ts';
import {
  plainResultExpected,
  sameNominal,
} from '../../../compiler/checker/types/fitting/expected/index.ts';
import { futuresOf } from '../../../compiler/checker/types/type/functions/futures.ts';
import type { Type } from '../../../compiler/checker/types/type/index.ts';
import { membersOf, ownInstanceOf } from '../../../compiler/checker/types/type/index.ts';
import { literalText } from '../../../compiler/checker/types/type/literals.ts';
import { unfolded } from '../../../compiler/checker/types/type/recursive-types.ts';
import { enumsExpected } from '../../../compiler/checker/types/written/names/named-types.ts';
import { callOfCallee } from '../../../compiler/syntax/expressions/calls/readings.ts';
import type { Expression } from '../../../compiler/syntax/expressions/index.ts';
import { literalNaming } from '../../../compiler/syntax/expressions/structs/built-types.ts';
import type { SyntaxTree } from '../../../compiler/syntax/tree/index.ts';
import { type Identifier, isMissingName } from '../../../compiler/syntax/tree/node.ts';
import { handlerOrElse, type SomeHandlers } from '../../../foundation/structures/kind-table.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { Candidate } from './candidate.ts';
import type { Cursor } from './cursor.ts';
import type { Place } from './place.ts';
import { placeholderChecker } from './placeholder/check.ts';
import type { ParsedPlace } from './placeholder/index.ts';
import { asWritten, holderIn, type PlaceholderParse } from './placeholder/parse.ts';
import type { MemberPlace } from './places/member.ts';
import { matchedTypeOf, patternStartedBy } from './places/patterns/matched-type.ts';
import { visibleNames } from './visible.ts';

/** The type expected of what `cursor` writes at `place`; undefined where nothing is expected. */
export function expectedTypeAt(cursor: Cursor, place: Place): Type | undefined {
  return memo(expectations, place, () =>
    handlerOrElse(expecters, place, () => undefined)(cursor, place),
  );
}

/**
 * The variants that may be written bare at `place`: those of the enums a value expected there may
 * be a variant of, its own and those inside its optionals, outermost first, as checking chooses
 * among them (§11.3); a name two of them share is the outermost's. Where a function value is
 * expected, the variants with fields of the enum its result is, their constructors (§6.4). Where a
 * type is expected that checking could not tell (an error, reported where it is written), any
 * variant may be the one meant, so the visible ones all stand.
 */
export function expectedVariants(cursor: Cursor, place: Place): readonly Candidate[] {
  const expected = expectedTypeAt(cursor, place);
  if (expected?.kind === 'error') {
    return visibleNames(cursor, isVariantEntity);
  }
  const result = plainResultExpected(expected, futuresOf(cursor.checker));
  const candidates = [
    ...variantsOf(cursor.checker, expected, () => true),
    ...variantsOf(cursor.checker, result, (variant) => variant.fields.length > 0),
  ];
  return candidates.filter(
    ({ name }, index) => candidates.findIndex((each) => each.name === name) === index,
  );
}

/**
 * The variants `expected`'s enums have that `admits` lets stand, as bare names. Of an enum a union
 * expects several instances of (`Opt<Int> | Opt<String>`), a variant is its declaration's, and only
 * one with fields stands: its arguments tell which instance it builds, where one with none leaves
 * the type arguments to be written (§8.1).
 */
function variantsOf(
  checker: Checker,
  expected: Type | undefined,
  admits: (variant: VariantMember) => boolean,
): readonly Candidate[] {
  return [...new Set(enumsExpected(expected))].flatMap((declaration) => {
    const instance = sameNominal(expected, declaration);
    const enumType = instance ?? ownInstanceOf(boundTypeEntity(declaration));
    return (checker.variantsOf(enumType) ?? [])
      .filter((variant) => admits(variant) && (instance !== undefined || variant.fields.length > 0))
      .map(
        (variant): Candidate => ({
          name: variant.name,
          subject: { kind: 'variant', variant, enum: enumType },
        }),
      );
  });
}

/**
 * The literals of the literal types a value expected at `place` may be (§4.3), a key naming a field
 * among them (§5.2 Key types): the expected type's own, or its union members', each spelled as
 * source writes it. `true` and `false` are words already offered.
 */
export function expectedLiterals(cursor: Cursor, place: Place): readonly Candidate[] {
  const expected = expectedTypeAt(cursor, place);
  if (expected === undefined) {
    return [];
  }
  return membersOf(unfolded(expected)).flatMap((member): Candidate[] =>
    member.kind === 'literal' &&
    typeof member.value !== 'boolean' &&
    (typeof member.value !== 'string' ||
      cursor.checker.literalKey(cursor.module, expected, member.value).nameable)
      ? [{ name: literalText(member.value), subject: { kind: 'literal', type: member } }]
      : [],
  );
}

/** Whether `candidate` is a bare variant name, which only an expected enum admits (§5.3). */
export function isBareVariant({ subject }: Candidate): boolean {
  return subject.kind === 'entity' && isVariantEntity(subject.entity);
}

function isVariantEntity({ kind }: Entity): boolean {
  return kind === 'variants';
}

const expectations = new WeakMap<Place, Type | undefined>();

/**
 * What a place expects, for each kind expecting anything: a value is written where the grammar or
 * an argument is, and a pattern starts where its matched value is tested.
 */
const expecters: SomeHandlers<Cursor, Place, [], Type | undefined> = {
  grammar: expectedOfValue,
  stringText: expectedOfString,
  callArgument: expectedOfValue,
  member: expectedOfQualified,
  pattern: expectedOfPatternStart,
};

/**
 * After a type's name, where a value is written, what the checker expects of the static or variant
 * named through it, as of a name written alone (§6.4): the program's tree holds that member access
 * as it stands. A value's member has no expectation of its own to rank by.
 */
function expectedOfQualified(
  cursor: Cursor,
  { names, head, access }: MemberPlace,
): Type | undefined {
  const { checker, module } = cursor;
  const qualified = names === 'value' && head !== undefined ? access : undefined;
  return qualified && checker.lookup.bodyHolding(module, qualified)?.expectedOf(qualified);
}

/**
 * What the checker expects of the value written at `place`: of a call's argument, what its
 * parameter will be once the call is whole, where only one function can be meant.
 */
function expectedOfValue(cursor: Cursor, { parsed }: ParsedPlace): Type | undefined {
  const placeholder = parsed.chain.at(-1);
  if (placeholder?.kind !== 'Identifier') {
    return undefined;
  }
  const standing = cursor.name?.kind === 'identifier' ? asWritten(cursor) : undefined;
  const written = standing?.chain.at(-1);
  return standing !== undefined && written?.kind === 'Identifier' && !isMissingName(written)
    ? expectedOfPlaceholder(cursor, standing.tree, valueNamedBy(standing, written))
    : expectedOfPlaceholder(cursor, parsed.tree, valueNamedBy(parsed, placeholder));
}

/**
 * What the checker expects of the String literal the cursor writes in, a key of a struct among it.
 */
function expectedOfString(
  cursor: Cursor,
  { parsed, text }: Extract<ParsedPlace, { readonly kind: 'stringText' }>,
): Type | undefined {
  return expectedOfPlaceholder(cursor, parsed.tree, text.literal);
}

/**
 * Where a pattern starts, the type it matches (places/patterns/matched-type.ts); its variants fit.
 */
function expectedOfPatternStart(cursor: Cursor, { parsed }: ParsedPlace): Type | undefined {
  const holder = parsed.chain.at(-2);
  const pattern = holder === undefined ? undefined : patternStartedBy(parsed, holder);
  return pattern === undefined ? undefined : matchedTypeOf(cursor, parsed, pattern);
}

/**
 * The value the name `name` writes, `parsed` holding it: the struct or variant literal it names
 * (`Ok‸{(v)}`, `Ok‸:`), whose type the tree holds as a written type, the call it is the callee of
 * (`Ok‸(v)`, `Ok‸<Int, String>(v)`), the function it names given type arguments (`Ok‸<Int, String>`),
 * or the name itself.
 */
function valueNamedBy(parsed: PlaceholderParse, name: Identifier): Expression {
  const { chain } = parsed;
  const holder = holderIn(parsed, name);
  const holders = chain.slice(0, chain.indexOf(name)).reverse();
  const applied = holder?.kind === 'TypeApplication' && holder.target === name ? holder : undefined;
  return (
    (holder === undefined ? undefined : literalNaming(holderIn(parsed, holder), holder)) ??
    callOfCallee(name, holders) ??
    applied ??
    name
  );
}

/** What the checker expects of `value`, `tree` checked in place of the cursor's module's. */
function expectedOfPlaceholder(
  cursor: Cursor,
  tree: SyntaxTree,
  value: Expression,
): Type | undefined {
  return placeholderChecker(cursor, tree)
    .lookup.bodyHolding(cursor.module, value)
    ?.expectedOf(value);
}
