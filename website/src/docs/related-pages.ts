/**
 * The end of every page: the pages related to it, in one form on them all.
 *
 * - A page's front matter names them by their slugs (`related`), whatever their place in the page
 *   list. Starlight's cards below the list link the pages before and after; a neighbour that is
 *   related is named all the same, since the Markdown twins hold the list and no cards.
 * - Titles and descriptions come from the pages themselves, so a list never says something else than
 *   the page it names.
 */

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
