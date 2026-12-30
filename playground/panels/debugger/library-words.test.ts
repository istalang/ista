/** Whose a library frame is said to be: its package and version, as the program's interface lists them. */

import { describe, expect, it } from 'vitest';
import { libraryWords } from './library-words.ts';

const of = (name: string, version: string) => ({ name, version, links: {} });

const packages = {
  '/pkg': of('shop', '0.1.0'),
  '/lib/orm': of('github.com/istalang/ista/examples/orm/library', '0.3.1'),
  '/lib/orm/lib/sql': of('sql', '2.0.0'),
};

describe('a library frame', () => {
  it.each([
    ['the standard library', '/std/runtime.delegate<#/pkg/main.Receipt<>>', 'library std'],
    [
      'a package by the name the code reaches it by, and its version',
      '/lib/orm/query.Query<#/pkg/main.Item<>>.all',
      'library orm 0.3.1',
    ],
    [
      'the package nearest its module, of two it is under',
      '/lib/orm/lib/sql/text.quoted',
      'library sql 2.0.0',
    ],
    ['a block of a package', '/lib/orm/query.all.lambda', 'library orm 0.3.1'],
    ['no package where the interface lists none for it', '/lib/other/main.run', 'library'],
  ])('is of %s', (_, function_, words) => {
    expect(libraryWords(function_, { packages })).toBe(words);
  });

  it('is a library alone while no interface is known', () => {
    expect(libraryWords('/lib/orm/query.all')).toBe('library');
  });
});
