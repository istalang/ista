/**
 * What a selection covers (docs/work/playground/design.md §10): the start or context selected and
 * every context it started, however far down. With nothing selected, everything.
 *
 * One reading for every panel and for the tabs' counts, so a panel never shows what its tab did
 * not count.
 */

import { type RanBy, streamOf, type Viewed } from '@istalang/ista/playground';

export type Scope = (ran: RanBy) => boolean;

export function scopeOf({ selection, contexts }: Pick<Viewed, 'selection' | 'contexts'>): Scope {
  if (selection === undefined) {
    return () => true;
  }
  // A stream is one per start or context, so its name tells two of them apart.
  const covered = new Set([streamOf(selection)]);
  // A child may be heard of before its parent: go round until nothing more is covered.
  for (let grew = true; grew; ) {
    grew = false;
    for (const { name, parent } of contexts.values()) {
      const own = streamOf({ context: name });
      if (!covered.has(own) && parent !== undefined && covered.has(streamOf(parent))) {
        covered.add(own);
        grew = true;
      }
    }
  }
  return (ran) => covered.has(streamOf(ran));
}

/** `items` split by `scope`: those of `by` it covers, and how many it leaves out. */
export function scoped<Item>(
  items: readonly Item[],
  by: (item: Item) => RanBy | undefined,
  scope: Scope,
): { readonly inside: readonly Item[]; readonly elsewhere: number } {
  const inside = items.filter((item) => {
    const ran = by(item);
    return ran !== undefined && scope(ran);
  });
  return { inside, elsewhere: items.length - inside.length };
}
