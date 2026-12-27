/**
 * The brand's images, written from their sources (`npm run brand`; commit what it writes). This
 * folder holds every source as an SVG; whoever shows an image reads it where that tool looks, so each
 * image below goes to its reader's folder. The site imports its wordmark from `brand/` itself.
 *
 * The README's wordmarks stay in `.github/logo/`, never beside their sources: the READMEs already
 * published on npm and the VS Code Marketplace link to them there on `main`.
 *
 * GitHub reads no social card or avatar from a repository: those in `brand/uploads/` are uploaded
 * by hand, in the repository's and the organization's settings, so Git ignores them.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const brand = import.meta.dirname;
const root = dirname(brand);

/** Fine enough that every image is a source scaled down. */
const density = 600;

const cornerRadius = / rx="[^"]*"/u;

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
  'brand/uploads/github-social-card.png': { source: 'github-social-card', height: 640 },
  'brand/uploads/github-avatar.png': { source: 'symbol', height: 1024, square: true },
  'brand/uploads/github-avatar-is.png': { source: 'icon', height: 1024, square: true },
};

/** Sources served as they are, from a folder their reader fixes. */
const copies: Readonly<Record<string, string>> = { 'website/public/favicon.svg': 'symbol' };

function sourceOf(name: string): string {
  return readFileSync(join(brand, `${name}.svg`), 'utf8');
}

function write(path: string, content: string | Buffer): void {
  const target = join(root, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

for (const [path, name] of Object.entries(copies)) {
  write(path, sourceOf(name));
}

await Promise.all(
  Object.entries(images).map(async ([path, { source, height, square }]) => {
    const svg = square ? sourceOf(source).replace(cornerRadius, '') : sourceOf(source);
    write(path, await sharp(Buffer.from(svg), { density }).resize({ height }).png().toBuffer());
  }),
);
