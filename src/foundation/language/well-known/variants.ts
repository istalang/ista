/**
 * The variants and fields the toolchain builds and takes apart by name (§8.4, §8.2, §12): a
 * union's enum, `Result`, `Step` and `RangeEnd`.
 */

/**
 * How a union's enum lays out its values (§4.2, lowering/tables/type-table/index.ts): a variant per
 * member, named as the member is spelled, so `none`'s is `None`, holding a member's value in its
 * one field.
 */
export const unionLayout = { noneVariant: 'None', valueField: 'value' } as const;

/** The variants of `Result` (§12): `?` passes on an `Err` and takes the `Ok` value. */
export const resultVariants = { ok: 'Ok', err: 'Err' } as const;

/**
 * The variants of `Step` (§8.4): a loop runs its body on a `Next`'s one field, and ends on `Done`.
 */
export const stepVariants = { next: 'Next', done: 'Done' } as const;

/** The end stored by range syntax (§19.3) until its consumer can interpret the bound. */
export const rangeEndLayout = {
  open: 'Open',
  exclusive: 'Exclusive',
  inclusive: 'Inclusive',
  valueField: 'value',
} as const;

/**
 * The key naming an enum value's variant in its JSON object (§17.4), which the json module's
 * helpers are given, so no field of a variant may take it.
 */
export const variantTagKey = '_type';

/**
 * A `Result` as a host gives or takes one, and as its JSON reads (§12, §17.4): the one shape of
 * each side, so no host module and no page spells a variant's name or the tag's key again.
 */
export type ResultValue<Value = unknown, Failure = unknown> =
  | { readonly [variantTagKey]: typeof resultVariants.ok; readonly value: Value }
  | { readonly [variantTagKey]: typeof resultVariants.err; readonly error: Failure };

/** A result's success holding `value`. */
export const successOf = <Value>(value: Value) =>
  ({ [variantTagKey]: resultVariants.ok, value }) as const;

/** A result's failure holding `error`. */
export const failureOf = <Failure>(error: Failure) =>
  ({ [variantTagKey]: resultVariants.err, error }) as const;

/** Whether `result` is a success, whose `value` is then read; a failure's `error` otherwise. */
export const isSuccess = <Value, Failure>(
  result: ResultValue<Value, Failure>,
): result is Extract<ResultValue<Value, Failure>, { readonly value: Value }> =>
  result[variantTagKey] === resultVariants.ok;
