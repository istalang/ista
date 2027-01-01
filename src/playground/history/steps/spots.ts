/**
 * How the places two steps stand at relate (docs/arch/playground.md, Stepping), the one home of
 * it: nothing compares lines or columns beside these. A site stands on the words it says
 * (`Site.words`), or where it says none, as a trace's frame and a wait, at its own place.
 */

import type { Site, SitePoint, SiteWords } from '../../../runtime/observer/sites.ts';

/** Where the words `site` stands on begin and what they end before: its own place, saying none. */
const wordsOf = (site: Site): { readonly from: SitePoint; readonly to: SitePoint | undefined } =>
  site.words ?? { from: site, to: undefined };

const isSamePoint = (one: SitePoint | undefined, other: SitePoint | undefined): boolean =>
  one?.line === other?.line && one?.column === other?.column;

/** Whether `one` and `other` are of the same words: the one rule of where a step stands. */
export function isSameSpot(one: Site, other: Site | undefined): boolean {
  if (other === undefined || one.module !== other.module) {
    return false;
  }
  const [its, others] = [wordsOf(one), wordsOf(other)];
  return isSamePoint(its.from, others.from) && isSamePoint(its.to, others.to);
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
 * `site` as a place says it, standing on `words`: at where they begin, so the line a place says
 * is the line its words are marked on, whatever line its statement began on. A statement's step
 * keeps its own place beside its words (a breakpoint and a line's values are placed by it); a
 * frame, and so a stop, is said through this alone.
 */
export const standingAt = (site: Site, words: SiteWords): Site => ({
  ...site,
  line: words.from.line,
  column: words.from.column,
  words,
});

/** `site` as a place says it (`standingAt`), on the words it has: itself where it has none. */
export const atItsWords = (site: Site | undefined): Site | undefined =>
  site?.words === undefined ? site : standingAt(site, site.words);

/**
 * `said`, where a wait says it is, on the words of the stand `stood` its frame stands on, where
 * it is on a line of them: a wait says its own place, and no words.
 */
export const onWordsOf = (said: Site, stood: Site | undefined): Site =>
  stood?.words !== undefined && isOnLinesOf(stood, said) ? standingAt(said, stood.words) : said;
