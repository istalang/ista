/**
 * The brand's images, written from their sources (`npm run brand`; commit what it writes): PNGs,
 * copies, and modules for a page with no file of its own to serve. This
 * folder holds every source as an SVG; whoever shows an image reads it where that tool looks, so each
 * image below goes to its reader's folder. The site imports its wordmark from `brand/` itself.
 *
 * The README's wordmarks stay in `.github/logo/`, never beside their sources: the READMEs already
 * published on npm and the VS Code Marketplace link to them there on `main`.
 *
 * GitHub reads no social card or avatar from a repository: each is uploaded by hand, in the
 * repository's and the organization's settings. The social card is the site's, which the site's pages
 * name (`website/src/site.ts`); the avatars have no other reader, so they go to `brand/uploads/`,
 * which Git ignores.
 *
 * A source is written to be edited: its text is `<text>`, drawn as paths here (`outlined-text.ts`),
 * and another source it shows is an `<image>` naming that file, inlined here, since a rasterizer
 * given the text of an SVG reads no file beside it.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { withOutlinedText } from './outlined-text.ts';

const brand = import.meta.dirname;
const root = dirname(brand);

/** Fine enough that every image is a source scaled down. */
const density = 600;

const cornerRadius = / rx="[^"]*"/u;
const shownSource = /href="(?<shown>[\w-]+)\.svg"/gu;

interface Image {
  readonly source: string;
  readonly height: number;
  /** A tile whose corners its reader rounds itself. */
  readonly square?: true;
}

const images: Readonly<Record<string, Image>> = {
  '.github/logo/wordmark-on-dark.png': { source: 'wordmark-on-dark', height: 240 },
  '.github/logo/wordmark-on-light.png': { source: 'wordmark-on-light', height: 240 },
  '.github/logo/wordmark-tile.png': { source: 'wordmark-tile', height: 320 },
  '.vscode/extensions/ista/icon.png': { source: 'icon', height: 256 },
  'website/public/social-card.png': { source: 'social-card', height: 640 },
  'brand/uploads/github-avatar.png': { source: 'symbol', height: 1024, square: true },
  'brand/uploads/github-avatar-is.png': { source: 'icon', height: 1024, square: true },
};

/** Sources served as they are, from a folder their reader fixes. */
const copies: Readonly<Record<string, string>> = { 'website/public/favicon.svg': 'symbol' };

/**
 * Sources a page draws with no file of its own to serve: a module holding the source as a data
 * URL, by the name it exports. The playground's page is built into the package and shown by shells
 * that serve what they choose, so its symbol travels in its code.
 */
const modules: Readonly<Record<string, { readonly source: string; readonly name: string }>> = {
  'playground/frame/top-bar/brand-symbol.ts': { source: 'symbol', name: 'brandSymbol' },
};

const svgUrl = 'data:image/svg+xml,';

/** The module of `source` as a data URL, as the formatter leaves it. */
const moduleOf = (source: string, name: string): string =>
  [
    '/**',
    ` * The brand's ${source} as a data URL, written from \`brand/${source}.svg\` by \`npm run brand\`: edit`,
    ' * the source, never this.',
    ' */',
    '',
    `export const ${name} =`,
    "  // biome-ignore lint/security/noSecrets: a drawing's paths read as one to the lint.",
    `  '${svgUrl}${encodeURIComponent(sourceOf(source).trim()).replaceAll("'", '%27')}';`,
    '',
  ].join('\n');

function sourceOf(name: string): string {
  return readFileSync(join(brand, `${name}.svg`), 'utf8');
}

function write(path: string, content: string | Buffer): void {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

/** A source as a rasterizer draws it whole: its text outlined, the sources it shows inlined. */
function drawable(name: string): string {
  return withOutlinedText(sourceOf(name)).replace(
    shownSource,
    (_, shown: string) =>
      `href="data:image/svg+xml;base64,${Buffer.from(drawable(shown)).toString('base64')}"`,
  );
}

for (const [path, name] of Object.entries(copies)) {
  write(path, sourceOf(name));
}
for (const [path, { source, name }] of Object.entries(modules)) {
  write(path, moduleOf(source, name));
}

await Promise.all(
  Object.entries(images).map(async ([path, { source, height, square }]) => {
    const svg = square ? drawable(source).replace(cornerRadius, '') : drawable(source);
    write(path, await sharp(Buffer.from(svg), { density }).resize({ height }).png().toBuffer());
  }),
);
