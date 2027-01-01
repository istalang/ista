/**
 * How the places two steps stand at relate (docs/arch/playground.md, Stepping), the one home of
 * it: nothing compares lines or columns beside these. A site stands on the words it says
 * (`Site.words`), or where it says none, as a trace's frame and a wait, at its own place.
 */

import type { Site, SitePoint } from '../../../runtime/observer/sites.ts';

/** Where the words `site` stands on begin and what they end before: its own place, saying none. */
const wordsOf = (site: Site): { readonly from: SitePoint; readonly to: SitePoint | undefined } =>
  site.words ?? { from: site, to: undefined };

const isSamePoint = (one: SitePoint | undefined, other: SitePoint | undefined): boolean =>
  one?.line === other?.line && one?.column === other?.column;

/** Whether the point `one` comes before `other` in their module's text. */
const isBefore = (one: SitePoint, other: SitePoint): boolean =>
  one.line < other.line || (one.line === other.line && one.column < other.column);

/** Whether `one` and `other` are of the same words: the one rule of where a step stands. */
export function isSameSpot(one: Site, other: Site | undefined): boolean {
  if (other === undefined || one.module !== other.module) {
    return false;
  }
  const [its, others] = [wordsOf(one), wordsOf(other)];
  return isSamePoint(its.from, others.from) && isSamePoint(its.to, others.to);
}

/**
 * Whether `inner` is among the words `outer` is of, itself included: what the block handed to a
 * call wrote is that call's own words. Of an `outer` that says no words, on its line.
 */
export function isWithinWordsOf(inner: Site, outer: Site | undefined): boolean {
  if (outer === undefined || inner.module !== outer.module) {
    return false;
  }
  const [its, around] = [wordsOf(inner), wordsOf(outer)];
  if (around.to === undefined) {
    return its.from.line === around.from.line;
  }
  return !(isBefore(its.from, around.from) || isBefore(around.to, its.to ?? its.from));
}

/**
 * Whether `at`, where a wait or a frame says it is, is on a line `stand` covers: from where its
 * statement begins to where its words end.
 */
export const isOnLinesOf = (stand: Site, at: Site | undefined): boolean =>
  stand.module === at?.module &&
  at.line >= Math.min(stand.line, wordsOf(stand).from.line) &&
  at.line <= (stand.words?.to.line ?? stand.line);

/**
 * `said`, where a wait says it is, on the words of the stand `stood` its frame stands on, where
 * it is on a line of them: a wait says its own place, and no words.
 */
export const onWordsOf = (said: Site, stood: Site | undefined): Site =>
  stood?.words !== undefined && isOnLinesOf(stood, said) ? { ...said, words: stood.words } : said;
