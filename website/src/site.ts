/** Where the site is, and where its links outside go: the one place naming each. */

export const site = {
  name: 'Ista',
  url: 'https://istalang.com',
  repository: 'https://github.com/istalang/ista',
  install: 'npm i -D @istalang/ista',
  /** The image a link to a page is shown with, written from `brand/social-card.svg` (`npm run brand`). */
  socialCard: {
    path: '/social-card.png',
    alt: 'Ista: a typed language where programs wait for years',
  },
} as const;
