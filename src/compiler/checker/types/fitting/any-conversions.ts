/**
 * What a value fitted as the checker fits it puts into an `any` (§8.3): the value itself, member by
 * member, where it converts into one; its parts, where it converts part by part or into an
 * anonymous struct (conversion-parts.ts); a union's members, where it goes into a union member by
 * member; into each `any` it may enter, a value of a type not known yet. Read wherever what enters
 * an `any` is judged: its witnesses, each call through it may run (rules/lifetimes), and the
 * inferred contexts they read (resolution/conformance/witnesses/witness-contexts.ts).
 */

import type { NodeOf } from '../../../syntax/tree/node.ts';
import type { Checker } from '../../check.ts';
import type { CheckedBody, HeldRead } from '../../surface/body/checked-body.ts';
import { isKeyedFit, type WrittenFit } from '../../surface/body/checked-fit.ts';
import type { Witness } from '../../surface/calls/resolved-call.ts';
import { sameNormalForm } from '../identity/identity.ts';
import { UnfoldingPairs } from '../identity/unfolding-pairs.ts';
import { isKnown } from '../parts/knowing.ts';
import { meetsIn, mentionsError } from '../parts/type-parts.ts';
import { type AnyType, anyOfTrait, membersOf, type TraitBound, type Type } from '../type/index.ts';
import { unfolded } from '../type/recursive-types.ts';
import { conversionParts, type PartRules, partPairs, splitProducts } from './conversion-parts.ts';
import type { Fit } from './fit/index.ts';

/** A value put into an `any`: the `any` type, and the value's own type. */
export interface Conversion {
  readonly to: AnyType;
  readonly member: Type;
}

/**
 * What a copy of a value of `from` into a value of `into`, converted as `fit` says, puts into an
 * `any`: into a field a key naming several gives, what it would put into any of them.
 */
export function conversionsOf(
  rules: PartRules,
  { from, into, fit }: { readonly from: Type; readonly into: Type; readonly fit: WrittenFit },
): readonly Conversion[] {
  const relating = new UnfoldingPairs();
  const conversions = isKeyedFit(fit)
    ? membersOf(into).flatMap((field) => anyConversionsBetween(rules, from, field, relating))
    : fitConversions(rules, { from, to: into, fit }, relating);
  return conversions.filter(({ member }) => !mentionsError(member));
}

/** A witness a value put into an `any` carries: the trait bound it meets, at its `position` there. */
export interface PutWitness {
  readonly traitBound: TraitBound;
  readonly position: number;
  readonly witness: Witness;
}

/**
 * The witnesses `conversion` puts into its `any`, in each trait bound's order, as lowering finds
 * them (resolution/conformance/trait-objects.ts `memberWitnesses`); undefined where some can't be
 * named here, a type parameter's or a computed type's, for each call instantiating the function to
 * name. A value of another `any` puts in none.
 */
export function witnessesPutIn(
  rules: Pick<Checker, 'traitObjects'>,
  { to, member }: Conversion,
): readonly PutWitness[] | undefined {
  if (member.kind === 'any') {
    return [];
  }
  const put = to.traitBounds.flatMap((traitBound) =>
    (rules.traitObjects.memberWitnesses(anyOfTrait(traitBound), member) ?? []).map(
      (witness, position) => ({ traitBound, position, witness }),
    ),
  );
  const named =
    put.every(({ witness }) => witness.kind !== 'call' || witness.call.kind === 'function') &&
    (put.length > 0 || isKnown(member));
  return named ? put : undefined;
}

/** A value `body` puts into an `any`, and the site putting it there. */
export interface SitedConversion {
  /** Where the value is fitted, or the call instantiating the code that fits it. */
  readonly site: NodeOf<string>;
  readonly conversion: Conversion;
}

/**
 * Each value `body` puts into an `any` (§8.3): where one is fitted, and where a read takes out of
 * an `any` what another `any` holds of it (`heldConversions`).
 */
export function conversionsPutBy(
  rules: PartRules & Pick<Checker, 'traitObjects'>,
  body: Pick<CheckedBody, 'madeFits' | 'heldReads'>,
): readonly SitedConversion[] {
  return [
    ...body
      .madeFits()
      .flatMap(({ site, step: { from, to, fit } }) =>
        conversionsOf(rules, { from, into: to, fit }).map((conversion) => ({ site, conversion })),
      ),
    ...conversionsReadBy(rules, body),
  ];
}

/** What `body`'s reads of only some of what a value holds put into an `any` (`heldConversions`). */
export function conversionsReadBy(
  rules: Pick<Checker, 'traitObjects'>,
  body: Pick<CheckedBody, 'heldReads'>,
): readonly SitedConversion[] {
  return body
    .heldReads()
    .flatMap(({ site, from, member }) =>
      heldPairs({ from, member }).flatMap((pair) =>
        heldConversions(rules, pair).map((conversion) => ({ site, conversion })),
      ),
    );
}

/**
 * A type a read may take out of a value into an `any`: `holder`, some of what a value of `from`
 * holds, read as `to`. Both are as the code reading writes them, so an instantiation deciding
 * either decides the pair (`heldConversions`).
 */
export interface HeldPair {
  readonly from: Type;
  readonly holder: Type;
  readonly to: Type;
  /**
   * Whether `to` is an `any` type a test narrowed a type not known yet by (`T & any(Goes)`), which
   * the type read no longer names once the meet reduces: `Box` at `T = Box`, yet what the code
   * calls on the value it calls through `any(Goes)`.
   */
  readonly isTested: boolean;
}

/**
 * Each pair a read of `member` out of a value of `from` may bring together (§8.3, §11.3): what
 * `from` holds, with each type read that is an `any` type or may be made one, and each `any` type
 * a meet read names.
 */
export function heldPairs({
  from,
  member,
}: Pick<HeldRead, 'from' | 'member'>): readonly HeldPair[] {
  const read = membersOf(unfolded(member))
    .filter((to) => to.kind === 'any' || !isKnown(to))
    .map((to) => ({ to, isTested: false }));
  const tested = meetsIn(member)
    .flatMap((meet) => meet.parts.filter((part) => part.kind === 'any'))
    .map((to) => ({ to, isTested: true }));
  return [...read, ...tested].flatMap((target) =>
    membersOf(unfolded(from)).map((holder) => ({ from, holder, ...target })),
  );
}

/**
 * What the read `pair` stands for puts into an `any`, its types known: into each `any` type read
 * that `from` doesn't hold as it is, which a type test or a pattern narrowed to, the type held
 * where that `any` may hold it. An `any` held is put in as each type it holds in turn, which the
 * code running knows (constructs/declarations/expansion/held/held-members.ts), into the `any` the
 * type read names, a meet's own; a type not known yet is left the instantiation making it known.
 */
export function heldConversions(
  { traitObjects }: Pick<Checker, 'traitObjects'>,
  { from, holder, to, isTested }: HeldPair,
): readonly Conversion[] {
  const whole = membersOf(unfolded(from));
  return membersOf(unfolded(to))
    .filter((target): target is AnyType => target.kind === 'any')
    .filter((target) => !whole.some((each) => sameNormalForm(each, target)))
    .flatMap((target) =>
      membersOf(unfolded(holder))
        .filter((held) =>
          held.kind === 'any' ? !isTested : isKnown(held) && traitObjects.canHold(held, target),
        )
        .map((held) => ({ to: target, member: held })),
    );
}

/** The values a value of `from` fitted to `to` as `fit` says puts into an `any`. */
function fitConversions(
  rules: PartRules,
  { from, to, fit }: { readonly from: Type; readonly to: Type; readonly fit: Fit },
  relating: UnfoldingPairs,
): readonly Conversion[] {
  const { conversion, into } = fit;
  switch (conversion.kind) {
    case 'any':
      return membersOf(from).map((member) => ({ to: conversion.to, member }));
    case 'parts':
    case 'anonymousStruct':
      return partPairs(conversionParts(rules, from, conversion.to)).flatMap((part) =>
        anyConversionsBetween(rules, part.from, part.to, relating),
      );
    case 'split':
      return (splitProducts(from) ?? []).flatMap((product) =>
        anyConversionsBetween(rules, product, conversion.to, relating),
      );
    case 'undecided':
      // Only the instance knows the value's type: into each `any` it may go into, it is a member
      // not known yet, whose witnesses each call instantiating the function names.
      return membersOf(to).flatMap((target) =>
        target.kind === 'any' ? [{ to: target, member: from }] : [],
      );
    case 'none':
      return into !== undefined && into.member === undefined
        ? membersOf(from).flatMap((member) =>
            anyConversionsBetween(rules, member, into.union, relating),
          )
        : [];
    case 'async':
    case 'context':
    case 'tupled':
    case 'untupled':
    case 'base':
    case 'numeric':
      return [];
    default:
      return conversion satisfies never;
  }
}

/**
 * The values a value of `from` fitted to `to` puts into an `any`, as the checker fits them
 * (`fitOf`). A pair met again while it is read puts nothing new in.
 */
function anyConversionsBetween(
  rules: PartRules,
  from: Type,
  to: Type,
  relating: UnfoldingPairs,
): readonly Conversion[] {
  return relating.relate(from, to, [], (value, place) => {
    const fit = rules.fitOf(value, place);
    return fit === undefined
      ? []
      : fitConversions(rules, { from: value, to: place, fit }, relating);
  });
}
