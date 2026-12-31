/**
 * What a selection covers (playground/README.md, Page rules): the start or context selected and
 * every context it started, however far down, each with the jobs it delegated; a job selected is
 * its context selected. With nothing selected, everything.
 *
 * One reading for every panel and for the tabs' counts, so a panel never shows what its tab did
 * not count. In the package, where the fixture's panels and a plug-in's reach it as the frame's
 * own do: a second spelling of the rule (a selection covering itself alone) counted otherwise.
 */

import type { RanBy } from '../../protocol/ran-by.ts';
import { streamOf, trackOf } from '../../protocol/ran-by.ts';
import type { PageSession, PanelReport } from './panel-session.ts';

export type Scope = (ran: RanBy) => boolean;

/** What says what is selected and who started whom: a panel's session, or a page's view. */
export type Selecting = Pick<PageSession, 'selection' | 'contexts'>;

export function scopeOf({ selection, contexts }: Selecting): Scope {
  if (selection === undefined) {
    return () => true;
  }
  /** The stream of the start or context whose track `ran` is on, which tells two of them apart. */
  const track = (ran: RanBy) => streamOf(trackOf(ran));
  const covered = new Set([track(selection)]);
  // A child may be heard of before its parent: go round until nothing more is covered.
  for (let grew = true; grew; ) {
    grew = false;
    for (const { name, parent } of contexts.values()) {
      const own = streamOf({ context: name });
      if (!covered.has(own) && parent !== undefined && covered.has(track(parent))) {
        covered.add(own);
        grew = true;
      }
    }
  }
  return (ran) => covered.has(track(ran));
}

/** A panel's items as a selection splits them: those it covers, and how many it leaves out. */
export interface Scoped<Item> {
  readonly inside: readonly Item[];
  readonly elsewhere: number;
}

/**
 * `items` as `selecting`'s selection splits them, each by what ran it: with nothing selected, all
 * of them; one that nothing ran (a stand-in's own) is outside any selection made.
 */
export function scoped<Item>(
  selecting: Selecting,
  items: readonly Item[],
  by: (item: Item) => RanBy | undefined,
): Scoped<Item> {
  if (selecting.selection === undefined) {
    return { inside: items, elsewhere: 0 };
  }
  const scope = scopeOf(selecting);
  const inside = items.filter((item) => {
    const ran = by(item);
    return ran !== undefined && scope(ran);
  });
  return { inside, elsewhere: items.length - inside.length };
}

/** A tab's report of a scoped list: what the panel lists, counted, so the two cannot differ. */
export const reportOf = (
  { inside, elsewhere }: Scoped<unknown>,
  attention = false,
): PanelReport => ({ count: inside.length, elsewhere, attention });
