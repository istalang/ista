/** Whose a library's code is said to be: its package and version, as the program's interface lists them. */

import { describe, expect, it } from 'vitest';
import { libraryWords } from './library-words.ts';

const of = (name: string, version: string) => ({ name, version, links: {} });

const packages = {
  '/pkg': of('shop', '0.1.0'),
  '/lib/orm': of('github.com/istalang/ista/examples/orm/library', '0.3.1'),
  '/lib/orm/lib/sql': of('sql', '2.0.0'),
};

describe("a library's module", () => {
  it.each([
    ['the standard library', '/std/runtime', 'library std'],
    [
      'a package by the name the code reaches it by, and its version',
      '/lib/orm/query',
      'library orm 0.3.1',
    ],
    [
      'the package nearest its module, of two it is under',
      '/lib/orm/lib/sql/text',
      'library sql 2.0.0',
    ],
    ['no package where the interface lists none for it', '/lib/other/main', 'library'],
  ])('is of %s', (_, module, words) => {
    expect(libraryWords(module, { packages })).toBe(words);
  });

  it('is a library alone while no interface is known', () => {
    expect(libraryWords('/lib/orm/query')).toBe('library');
  });
});
