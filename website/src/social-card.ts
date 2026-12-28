/**
 * The tags by which a link to a page of the site is shown as its card, the same on the landing page
 * and on every page of the docs. A card's image is named by its whole address: its readers resolve
 * no relative one.
 */

import { site } from './site.ts';

type Tag =
  | { readonly property: string; readonly content: string }
  | { readonly name: string; readonly content: string };

export const socialCardTags: readonly Tag[] = [
  { property: 'og:image', content: `${site.url}${site.socialCard.path}` },
  { property: 'og:image:alt', content: site.socialCard.alt },
  { name: 'twitter:card', content: 'summary_large_image' },
];
