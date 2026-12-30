/** Decimal's canonical base-ten parts, shared at the literal-service and native boundaries. */
export interface DecimalParts {
  readonly units: bigint;
  readonly scale: bigint;
}

/** The Decimal extern's persisted payload, whether built by a literal or by a native. */
export function decimalPayload({ units, scale }: DecimalParts): readonly [bigint, bigint] {
  return [units, scale];
}

/** The identity of a canonical Decimal, including as an exhaustiveness or constant-map key. */
export function decimalKey({ units, scale }: DecimalParts): string {
  return `Decimal:${units}:${scale}`;
}
export function sameDecimal(left: DecimalParts, right: DecimalParts): boolean {
  return left.units === right.units && left.scale === right.scale;
}

/**
 * A canonical Decimal in digits, as its `toString` writes it (decimal.ista `_written`): no
 * exponent, and no zeros ending its fraction, since the canonical form holds none. For whoever
 * shows a value without running the program, a record's reader.
 */
export function decimalText({ units, scale }: DecimalParts): string {
  const digits = (units < 0n ? -units : units).toString();
  const sign = units < 0n ? '-' : '';
  if (scale === 0n) {
    return `${sign}${digits}`;
  }
  const padded = digits.padStart(Number(scale) + 1, '0');
  const point = padded.length - Number(scale);
  return `${sign}${padded.slice(0, point)}.${padded.slice(point)}`;
}
