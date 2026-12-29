/**
 * What the package ships of the page, as `ista dev` reads it: every file at its name under
 * `dist/playground-page/`, each in its format.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { pageFiles, readPageOutputs } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { distRoot } from '../test/built-modules.test-kit.ts';

it('ships the page and what it tells `ista dev`, each at its name', () => {
  const builtPage = new URL('playground-page/', distRoot());
  const read = (file: string): string => readFileSync(new URL(file, builtPage), 'utf8');
  expect(readdirSync(builtPage).toSorted()).toEqual([
    'classes.txt',
    'importmap.json',
    'index.html',
    'page.css',
    'page.js',
    'react-exports.json',
    'styles.css',
  ]);
  expect(read(pageFiles.page)).toContain(`./${pageFiles.script}`);
  expect(read(pageFiles.page)).toContain(`./${pageFiles.stylesheet}`);
  expect(readPageOutputs(read)).toEqual({
    imports: {},
    sharedExports: {},
    classes: [],
    styles: expect.stringContaining('@import "tailwindcss"'),
  });
});
