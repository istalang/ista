/**
 * The end of every page: the pages related to it, in one form on them all.
 *
 * - A page's front matter names them by their slugs (`related`), an earlier page among them: a reader
 *   comes from a search as often as from the page before.
 * - It never names the page after it in the page list: Starlight's card links that one below the list.
 * - Titles and descriptions come from the pages themselves, so a list never says something else than
 *   the page it leads to.
 */

import { sections } from './page-list.ts';
import { slugsOf } from './sections.ts';

const pageList = sections.flatMap(slugsOf);

/** The pages `slug` lists as related, `named` being those of its front matter. */
export function relatedPages(slug: string, named: readonly string[]): readonly string[] {
  const place = pageList.indexOf(slug);
  const following = place < 0 ? undefined : pageList[place + 1];
  if (following !== undefined && named.includes(following)) {
    throw new Error(`'${slug}' names '${following}' in 'related', which comes right after it.`);
  }
  return named;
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
