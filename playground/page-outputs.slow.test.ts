/**
 * What the package ships of the page, as `ista dev` reads it: every file at its name under
 * `dist/playground/`, each in its format.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { distRoot } from '../test/built-modules.test-kit.ts';

it('ships the page and what it tells `ista dev`, each at its name', () => {
  const builtPage = new URL('playground/', distRoot());
  const read = (file: string): string => readFileSync(new URL(file, builtPage), 'utf8');
  expect(readdirSync(builtPage).toSorted()).toEqual([
    'classes.txt',
    'importmap.json',
    'index.html',
    'page.css',
    'page.js',
    'react-exports.json',
  ]);
  expect(read('index.html')).toContain('./page.js');
  expect(read('index.html')).toContain('./page.css');
  expect(JSON.parse(read('importmap.json'))).toEqual({ imports: {} });
  expect(JSON.parse(read('react-exports.json'))).toEqual({});
  expect(read('classes.txt')).toBe('');
});
