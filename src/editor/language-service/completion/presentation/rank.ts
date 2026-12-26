/**
 * Where a completion item stands in its list (item.ts): what a rank holds and the order it makes,
 * in the service's own terms, so the protocol's encoding of it (`sortText`) has one home, the LSP
 * provider, and the list's own reading of it (the item a list opens on) another, present.ts.
 */

/**
 * Where an item stands in its list: items fitting the type expected where they are written come
 * first, then by group, nearest first, then by priority, lowest first, then in the order their
 * declarations give them; within a rank, by name.
 */
export interface Rank {
  readonly fitsExpected: boolean;
  /** Where a name a scope offers comes from; absent where a place's own order is all (members). */
  readonly group?: RankGroup;
  /**
   * An order within a group, from 0 to 999: a required field before a defaulted one, a field
   * before a method, a variant no case covers yet before a covered one. Absent counts as 0.
   */
  readonly priority?: number;
  /**
   * Its place among kin a declaration lists in an order of their own, from 0 to 999: an enum's
   * variants, as their enum declares them. Absent counts as 0, leaving the name to decide.
   */
  readonly order?: number;
}

/** The groups, in the order they are offered. */
export const rankGroups = ['local', 'module', 'imported', 'prelude', 'keyword'] as const;

export type RankGroup = (typeof rankGroups)[number];

/** Highest priority, or order, a rank may hold. */
export const lowestPriority = 999;

/**
 * What a rank orders by, most significant first: fitting, then group (absent counts as the
 * first), then priority, then order. Items whose keys tie order by name.
 */
export function rankKeys({
  fitsExpected,
  group,
  priority = 0,
  order = 0,
}: Rank): readonly number[] {
  return [
    fitsExpected ? 0 : 1,
    group === undefined ? 0 : rankGroups.indexOf(group),
    priority,
    order,
  ];
}

/** What a list orders an item by: its rank, then its name. */
interface Ranked {
  readonly name: string;
  readonly rank?: Rank;
}

/** Whether `a` comes before `b` in a list: by their ranks' keys, then by name. */
export function ranksBefore(a: Ranked, b: Ranked): boolean {
  const keysOf = ({ rank }: Ranked) => (rank === undefined ? [] : rankKeys(rank));
  const [keysA, keysB] = [keysOf(a), keysOf(b)];
  const differing = keysA.findIndex((key, index) => key !== keysB[index]);
  return differing === -1 ? a.name < b.name : (keysA[differing] ?? 0) < (keysB[differing] ?? 0);
}
