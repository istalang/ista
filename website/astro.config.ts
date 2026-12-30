/**
 * The site: a landing page (`src/pages/index.astro`) and the docs, by Starlight, built to static
 * files.
 *
 * - Only a dark theme: the design has one, so the choice of theme is taken out
 *   (src/docs/components/).
 * - Code blocks are Expressive Code's, configured in ec.config.mjs.
 * - `@istalang/ista` is the toolchain's build, loaded by Node as a site of its users' would load it, so it
 *   is left out of the bundle.
 * - The playground (`src/pages/playground.astro`) is the one page that bundles the toolchain for
 *   a browser, and React where the site is Preact: the package's browser shims are told to the
 *   bundler for what a browser loads alone (`shimmedForBrowsers`), its workers are modules, Preact's plugin leaves the playground's workspace and the page's own folder (`src/playground/`) to React,
 *   and Tailwind builds that workspace's one stylesheet, which no other page loads.
 */

import preact from '@astrojs/preact';
import starlight from '@astrojs/starlight';
import { browserShims } from '@istalang/ista/browser-shims';
import tailwindcss from '@tailwindcss/vite';
import type { AstroUserConfig } from 'astro';
import { defineConfig } from 'astro/config';
import { sidebar } from './src/docs/sections.ts';
import { site } from './src/site.ts';
import { socialCardTags } from './src/social-card.ts';

const components = './src/docs/components';

type AstroVitePlugin = NonNullable<NonNullable<AstroUserConfig['vite']>['plugins']>[number];

/**
 * The package's browser shims, for what a browser loads alone: the page's bundle and its
 * workers'. As `resolve.alias` they would reach the server's side too, which Vite evaluates as
 * ES modules (the content sync, the pages rendered), where Node's own `buffer` and `util` are
 * right and the npm ports, CommonJS, cannot even load.
 */
const shimmedForBrowsers: AstroVitePlugin = {
  name: 'ista-browser-shims',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    const shim = Object.hasOwn(browserShims.alias, source) ? browserShims.alias[source] : undefined;
    if (shim === undefined || options.ssr) {
      return null;
    }
    return await this.resolve(shim, importer, { ...options, skipSelf: true });
  },
};

export default defineConfig({
  site: site.url,
  trailingSlash: 'always',
  vite: {
    ssr: { external: ['@istalang/ista'] },
    // Typed against the root's Vite, where Astro brings a copy of its own: one plugin API, two
    // declarations of it.
    plugins: [tailwindcss() as unknown as AstroVitePlugin, shimmedForBrowsers],
    define: browserShims.define,
    worker: { format: 'es', plugins: () => [shimmedForBrowsers] },
  },
  integrations: [
    preact({ exclude: ['**/playground/**'] }),
    starlight({
      title: site.name,
      logo: { src: '../brand/wordmark-on-dark.svg', alt: '', replacesTitle: true },
      favicon: '/favicon.svg',
      head: socialCardTags.map((attrs) => ({ tag: 'meta', attrs })),
      social: [{ icon: 'github', label: 'GitHub', href: site.repository }],
      sidebar,
      customCss: [
        '@fontsource-variable/geist',
        '@fontsource-variable/geist-mono',
        './src/styles/theme.css',
        './src/styles/docs.css',
      ],
      components: {
        // biome-ignore-start lint/style/useNamingConvention: Starlight names its components.
        Head: `${components}/head.astro`,
        PageTitle: `${components}/page-title.astro`,
        ThemeProvider: `${components}/theme-provider.astro`,
        ThemeSelect: `${components}/theme-select.astro`,
        // biome-ignore-end lint/style/useNamingConvention: Starlight names its components.
      },
    }),
  ],
});
