/** Which paths are a folder's own (folder-paths.ts), its look-alikes beside it among the rest. */

import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAtOrIn } from './folder-paths.ts';

const folder = join(sep, 'work', 'shop');

describe('a path at or in a folder', () => {
  it('is the folder itself and whatever lies under it', () => {
    expect(isAtOrIn(folder, folder)).toBe(true);
    expect(isAtOrIn(join(folder, 'main.ista'), folder)).toBe(true);
    expect(isAtOrIn(join(folder, '..cache', 'a'), folder)).toBe(true);
    expect(isAtOrIn(join(sep, 'work', 'a'), sep)).toBe(true);
  });

  it('is neither a folder beside it whose name begins alike, nor one above it', () => {
    expect(isAtOrIn(join(sep, 'work', 'shop-old', 'main.ista'), folder)).toBe(false);
    expect(isAtOrIn(join(sep, 'work', '..shop'), folder)).toBe(false);
    expect(isAtOrIn(join(sep, 'work'), folder)).toBe(false);
  });
});
