/**
 * Files held in memory answer as the disk does of the same files: a folder's sources by the one
 * rule (../sources.ts), whatever folders, nested packages and hidden names lie under it; a file
 * there or not; and a text read, or a throw where there is none.
 */

import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../test/project.test-kit.ts';
import { diskFiles } from './disk-files.ts';
import { memoryFiles } from './memory-files.ts';

const folder = fc.constantFrom('a', 'b', 'node_modules', 'vendor', '.hidden');
const fileName = fc.constantFrom(
  'm.ista',
  'n.test.ista',
  'package.ista',
  'package-lock.ista',
  '.dot.ista',
  'note.txt',
);
const path = fc
  .tuple(fc.array(folder, { maxLength: 3 }), fileName)
  .map(([folders, file]) => [...folders, file].join('/'));

describe('memoryFiles', () => {
  it('lists the sources the disk lists of the same files, for a folder and a suffix', () => {
    fc.assert(
      fc.property(fc.uniqueArray(path, { maxLength: 12 }), (paths) => {
        const root = tempProject(Object.fromEntries(paths.map((each) => [each, ''])));
        const memory = memoryFiles(new Map(paths.map((each) => [join(root, each), ''])));
        for (const directory of [root, join(root, 'a'), join(root, 'vendor')]) {
          for (const suffix of ['.ista', '.test.ista']) {
            expect(memory.sourcesIn(directory, suffix)).toEqual(
              diskFiles.sourcesIn(directory, suffix),
            );
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it('holds the files of its texts as they are at each asking, and no std source', () => {
    const texts = new Map([['/play/main.ista', 'fn a() -> Int: 1']]);
    const files = memoryFiles(texts);
    expect(files.isFile('/play/main.ista')).toBe(true);
    expect(files.read('/play/main.ista')).toBe('fn a() -> Int: 1');
    expect(files.isFile('/play/later.ista')).toBe(false);
    expect(() => files.read('/play/later.ista')).toThrow('No file is at /play/later.ista.');
    texts.set('/play/later.ista', '');
    expect(files.sourcesIn('/play', '.ista')).toEqual(['/play/later.ista', '/play/main.ista']);
    expect(files.stdModuleAt('/play/main.ista')).toBeUndefined();
  });
});
