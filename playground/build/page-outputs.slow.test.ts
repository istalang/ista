/**
 * What the package ships of the page, as `ista dev` reads it: every file at its name under
 * `dist/playground-page/`, each in its format.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { pageFiles, readPageOutputs } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { distRoot } from '../../test/built-modules.test-kit.ts';

const importedChunk = /from\s*"\.\/(?<chunk>[^"]+)"/gu;
const builtPage = new URL('playground-page/', distRoot());
const read = (file: string): string => readFileSync(new URL(file, builtPage), 'utf8');
const shared = ['react', 'react/jsx-runtime', 'react-dom', '@istalang/ista/playground/kit'];

describe('what the package ships of the page', () => {
  it('holds the page, with no import map of its own', () => {
    expect(readdirSync(builtPage)).toEqual(
      expect.arrayContaining([
        pageFiles.page,
        pageFiles.script,
        pageFiles.stylesheet,
        'styles.css',
        'library',
      ]),
    );
    expect(read(pageFiles.page)).toContain(`./${pageFiles.script}`);
    expect(read(pageFiles.page)).toContain(`./${pageFiles.stylesheet}`);
    expect(read(pageFiles.page)).not.toContain('importmap');
  });

  it('leads each module a panel shares with the page to a file of the page, with its export names', () => {
    const { imports, sharedExports } = readPageOutputs(read);
    expect(Object.keys(imports)).toEqual(shared);
    for (const file of Object.values(imports)) {
      expect(read(file)).not.toBe('');
    }
    expect(Object.keys(sharedExports)).toEqual(shared);
    expect(sharedExports.react).toEqual(expect.arrayContaining(['useState', 'createElement']));
    expect(sharedExports['react/jsx-runtime']).toEqual(
      expect.arrayContaining(['jsx', 'jsxs', 'Fragment']),
    );
    expect(sharedExports['@istalang/ista/playground/kit']).toEqual(
      expect.arrayContaining(['Button', 'Form', 'usePlayground']),
    );
  });

  it('shares one React between the page and what it gives a panel', () => {
    const { imports } = readPageOutputs(read);
    const chunksOf = (file: string) =>
      [...read(file).matchAll(importedChunk)].map((found) => found.groups?.chunk);
    const reactChunks = chunksOf(imports.react ?? '');
    expect(reactChunks).not.toEqual([]);
    expect(chunksOf(pageFiles.script)).toEqual(expect.arrayContaining(reactChunks));
  });

  it('names the classes of the page and the kit, and gives the stylesheet they are built against', () => {
    const { classes } = readPageOutputs(read);
    expect(classes).toEqual(
      expect.arrayContaining(['bg-pane', 'text-ink', 'h-dvh', 'small:hidden']),
    );
    expect(read('styles.css')).toContain('@import "tailwindcss" source(none)');
    expect(read('styles.css')).toContain('--color-ice');
  });

  it('ships the kit as a library that brings no React of its own, with its declarations', () => {
    const kit = read('library/kit.js');
    expect(kit).toContain('from "react"');
    expect(kit).not.toContain('react.production');
    expect(read('library/types/kit/kit.d.ts')).toContain('usePlayground');
  });
});
