/**
 * The end of every page: where to go from it, in one form on them all.
 *
 * - A page of a section read in order leads to the page after it, which the page list gives. Its front
 *   matter names the others by their slugs (`related`), an earlier page among them: a reader comes from a
 *   search as often as from the page before. It never names the page after it, which is listed anyway.
 * - Titles and descriptions come from the pages themselves, so a list never says something else than
 *   the page it leads to.
 */

import { sections } from './page-list.ts';
import { slugsOf } from './sections.ts';

const inOrder = sections.filter((section) => section.inOrder === true).flatMap(slugsOf);

/** The pages `slug` leads to, `named` being those of its front matter. */
export function relatedPages(slug: string, named: readonly string[]): readonly string[] {
  const place = inOrder.indexOf(slug);
  if (place < 0) {
    return named;
  }
  const following = inOrder.slice(place + 1, place + 2);
  const needless = named.find((each) => following.includes(each));
  if (needless !== undefined) {
    throw new Error(`'${slug}' names '${needless}' in 'related', which comes right after it.`);
  }
  return [...following, ...named];
}

/** What a list says of a page. */
export interface PageHead {
  readonly title: string;
  readonly description: string;
}

/** The section listing the pages at `slugs`, told by `headOf`; empty for none. */
export function relatedSection(
  slugs: readonly string[],
  headOf: (slug: string) => PageHead,
): string {
  if (slugs.length === 0) {
    return '';
  }
  const items = slugs.map((slug) => {
    const { title, description } = headOf(slug);
    return `- [${title}](/${slug}/): ${description}`;
  });
  return `\n\n## Related\n\n${items.join('\n')}`;
}
