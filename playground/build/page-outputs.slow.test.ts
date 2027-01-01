/**
 * What the package ships of the page, as `ista dev` reads it: every file at its name under
 * `dist/playground-page/`, each in its format.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pageFiles, readPageOutputs } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { distRoot } from '../../test/built-modules.test-kit.ts';

/** The names an ES module exports, as the build writes them. */
const exportList = /export\s*\{[^}]*\}/u;
const importedChunk = /from\s*"\.\/(?<chunk>[^"]+)"/gu;
const builtPage = new URL('playground-page/', distRoot());

/**
 * The most the local page's scripts may weigh together, minified, in characters: the page's own,
 * 0.9 MB with React's development build (0.63 MB built for release, and 1.73 MB before the
 * package said its modules have no import side effects), and its editor, 4.2 MB of Monaco with
 * none of its languages (editor-alone.ts; with them, 14 MB).
 */
const pageBudget = 5_500_000;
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

  it('leads each module a panel shares with the page to a file of the page, its names exported', () => {
    const { imports } = readPageOutputs(read);
    expect(Object.keys(imports)).toEqual(shared);
    for (const file of Object.values(imports)) {
      expect(read(file)).not.toBe('');
    }
    // React is CommonJS: the page's file of it is an ES module written with its names.
    const exported = (name: string) => exportList.exec(read(imports[name] ?? ''))?.[0];
    expect(exported('react')).toContain('useState');
    expect(exported('react/jsx-runtime')).toContain('jsxs');
    expect(exported('@istalang/ista/playground/kit')).toContain('usePlayground');
  });

  it('shares one React between the page and what it gives a panel', () => {
    const { imports } = readPageOutputs(read);
    const chunksOf = (file: string) =>
      [...read(file).matchAll(importedChunk)].map((found) => found.groups?.chunk);
    const reactChunks = chunksOf(imports.react ?? '');
    expect(reactChunks).not.toEqual([]);
    expect(chunksOf(pageFiles.script)).toEqual(expect.arrayContaining(reactChunks));
  });

  it('gives the stylesheet its classes are built against', () => {
    expect(read('styles.css')).toContain('@import "tailwindcss" source(none)');
    expect(read('styles.css')).toContain('--color-ice');
  });

  it('carries the page side of the package alone: no session, no runner, no build of a workspace', () => {
    const scripts = readdirSync(builtPage, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.js') && !file.startsWith('library'))
      .map(read);
    const carried = scripts.join('\n');
    // A sentence each of the session, the runner's stand-ins and the definition's encoding.
    for (const theirs of ['stop it before building', 'A playground takes no', 'avsc']) {
      expect(carried).not.toContain(theirs);
    }
    expect(carried.length).toBeLessThan(pageBudget);
  });

  it('is built for production whatever environment built it: no development JSX, no path of the machine', () => {
    const built = readdirSync(builtPage, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.js'))
      .map(read)
      .join('\n');
    // The development transform calls `jsxDEV`, which a production React leaves undefined, and
    // writes each element's source file beside it.
    expect(built).not.toContain('jsxDEV');
    expect(built).not.toContain(fileURLToPath(new URL('..', distRoot())));
  });

  it('ships the kit as a library that brings no React of its own, with its declarations', () => {
    const kit = read('library/kit.js');
    expect(kit).toContain('from "react"');
    expect(kit).not.toContain('react.production');
    expect(read('library/types/kit/kit.d.ts')).toContain('usePlayground');
  });
});
