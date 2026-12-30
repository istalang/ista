/** What a file or a folder of an edited project may be called, and why not. */

import { describe, expect, it } from 'vitest';
import { fileNameOf, whyNotAt } from './file-names.ts';

describe('a name typed', () => {
  it('is a source’s whether its suffix was typed or not', () => {
    expect(['prices', 'prices.ista', 'orders/buy', ''].map(fileNameOf)).toEqual([
      'prices.ista',
      'prices.ista',
      'orders/buy.ista',
      '',
    ]);
  });

  it.each([
    ['', 'Give it a name.'],
    ['orders/', 'Give it a name.'],
    ['a b.ista', 'A name has letters, digits, “_”, “-” and “.” alone.'],
    ['../out.ista', 'A name has letters, digits, “_”, “-” and “.” alone.'],
    ['/out.ista', 'A name has letters, digits, “_”, “-” and “.” alone.'],
    ['main.ista', 'main.ista is there already.'],
    ['Main.ista', 'Main.ista is there already.'],
    ['main.ista/x.ista', 'main.ista is a file.'],
    ['orders/buy.ista', undefined],
    ['orders', undefined],
  ])('%j is refused for %j', (path, why) => {
    expect(whyNotAt(path, ['main.ista', 'package.ista'])).toBe(why);
  });
});
