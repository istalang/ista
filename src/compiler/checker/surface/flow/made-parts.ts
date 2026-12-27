/**
 * How the parts of a value made (flow-ir.ts `Made`) read, for every reader alike, whatever stands
 * for a part: a flow's value, a register, a constant.
 */

/** A `Map` literal's entries of its `parts`: each spread whole at `spreads`, any other two a pair. */
export function entriesOf<Part>(parts: readonly Part[], spreads: readonly number[]) {
  const entries: ({ kind: 'spread'; value: Part } | { kind: 'entry'; key: Part; value: Part })[] =
    [];
  for (let index = 0; index < parts.length; index += 1) {
    const key = parts[index] as Part;
    if (spreads.includes(index)) {
      entries.push({ kind: 'spread', value: key });
    } else {
      index += 1;
      entries.push({ kind: 'entry', key, value: parts[index] as Part });
    }
  }
  return entries;
}

/** The parts of a struct literal `fields` names, each with its name (§5.2). */
export function namedParts<Part>(
  fields: readonly (string | undefined)[],
  parts: readonly Part[],
): (readonly [string, Part])[] {
  return fields.flatMap((name, index) =>
    name === undefined ? [] : [[name, parts[index] as Part] as const],
  );
}
