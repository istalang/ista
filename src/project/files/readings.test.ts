/**
 * The one rule of "still as it was read" (../project-files.ts `readings`), held over both halves
 * of the files seam by the same tests: the disk, by its stamps, and a memory, by its texts.
 * Nothing is told of what changed; a reading is only asked.
 */

import { join } from 'pathe';
import { describe, expect, it } from 'vitest';
import { settledProject, settledUnder, tempProject } from '../../../test/project.test-kit.ts';
import { overlaidFiles, type ProjectFiles } from '../project-files.ts';
import { diskFiles, keptDiskFiles } from './disk-files.ts';
import { memoryFiles } from './memory-files.ts';

/** Some files a test writes into, by path from `root`. */
interface Held {
  readonly files: ProjectFiles;
  readonly root: string;
  readonly write: (path: string, text: string) => void;
}

/** Files on disk under a folder of their own, each written long settled, its folders too. */
function onDisk(files: ProjectFiles): Held {
  const root = settledProject();
  return { files, root, write: (path, text) => settledUnder(root, path, text) };
}

function inMemory(): Held {
  const texts = new Map<string, string>();
  const root = '/play';
  return {
    files: memoryFiles(texts),
    root,
    write: (path, text) => texts.set(join(root, path), text),
  };
}

const halves = [
  ['the disk, each file read afresh', () => onDisk(diskFiles)],
  ['the disk, its texts kept', () => onDisk(keptDiskFiles)],
  ['a memory', inMemory],
] as const;

describe.each(halves)('a reading of %s', (_name, held) => {
  it('is current while the files it read stand, and no longer once one changed', () => {
    const { files, root, write } = held();
    write('a.ista', 'fn a(): 1');
    write('b.ista', 'fn b(): 1');
    const reading = files.readings();
    expect(reading.files.read(join(root, 'a.ista'))).toBe('fn a(): 1');
    expect(reading.isCurrent()).toBe(true);
    // A file it never asked of is none of it.
    write('b.ista', 'fn b(): 2');
    expect(reading.isCurrent()).toBe(true);
    // As long as the text before: on disk, only its stamp's ctime tells.
    write('a.ista', 'fn a(): 2');
    expect(reading.isCurrent()).toBe(false);
    expect(files.readings().isCurrent()).toBe(true);
  });

  it('holds what was looked for and not found, so a file added later is found', () => {
    const { files, root, write } = held();
    const [asked, read] = [files.readings(), files.readings()];
    expect(asked.files.isFile(join(root, 'later.ista'))).toBe(false);
    expect(() => read.files.read(join(root, 'lib/later.ista'))).toThrow();
    expect([asked.isCurrent(), read.isCurrent()]).toEqual([true, true]);
    write('later.ista', '');
    expect([asked.isCurrent(), read.isCurrent()]).toEqual([false, true]);
    write('lib/later.ista', '');
    expect(read.isCurrent()).toBe(false);
  });

  it("holds a folder's sources: one added under it, however deep, ends it", () => {
    const { files, root, write } = held();
    write('lib/a.ista', '');
    write('lib/deep/b.ista', '');
    const reading = files.readings();
    expect(reading.files.sourcesIn(join(root, 'lib'), '.ista')).toHaveLength(2);
    expect(reading.isCurrent()).toBe(true);
    write('other/c.ista', '');
    expect(reading.isCurrent()).toBe(true);
    write('lib/deep/c.ista', '');
    expect(reading.isCurrent()).toBe(false);
    expect(files.sourcesIn(join(root, 'lib'), '.ista')).toHaveLength(3);
  });

  it('holds whether a folder is there', () => {
    const { files, root, write } = held();
    const reading = files.readings();
    expect(reading.files.isDirectory(join(root, 'tests'))).toBe(false);
    expect(reading.isCurrent()).toBe(true);
    write('tests/a.test.ista', '');
    expect(reading.isCurrent()).toBe(false);
    expect(files.isDirectory(join(root, 'tests'))).toBe(true);
    expect(files.isDirectory(join(root, 'tests/a.test.ista'))).toBe(false);
  });

  it('holds a file noted for whoever reads it by other means', () => {
    const { files, root, write } = held();
    write('panel.tsx', 'export default 1;');
    const reading = files.readings();
    reading.note(join(root, 'panel.tsx'));
    expect(reading.isCurrent()).toBe(true);
    write('panel.tsx', 'export default 2;');
    expect(reading.isCurrent()).toBe(false);
  });

  it('holds what a reading within it asked, each ending by what it asked alone', () => {
    const { files, root, write } = held();
    write('a.ista', '');
    write('b.ista', '');
    const outer = files.readings();
    outer.files.read(join(root, 'a.ista'));
    const inner = outer.files.readings();
    inner.files.read(join(root, 'b.ista'));
    write('a.ista', 'fn a(): 1');
    expect([outer.isCurrent(), inner.isCurrent()]).toEqual([false, true]);
    const [around, within] = [files.readings(), files.readings()];
    around.files.readings().files.sourcesIn(root, '.ista');
    within.files.readings().files.isFile(join(root, 'b.ista'));
    write('c.ista', '');
    expect([around.isCurrent(), within.isCurrent()]).toEqual([false, true]);
    write('b.ista', 'fn b(): 1');
    expect(within.isCurrent()).toBe(false);
  });

  it('under open texts is current by the files under them: an open file is not asked of them', () => {
    const { files, root, write } = held();
    write('saved.ista', 'fn saved(): 1');
    write('lib.ista', 'fn lib(): 1');
    const open = new Map([[join(root, 'saved.ista'), 'fn saved(): 2']]);
    const reading = overlaidFiles(open, files).readings();
    expect(reading.files.read(join(root, 'saved.ista'))).toBe('fn saved(): 2');
    expect(reading.files.read(join(root, 'lib.ista'))).toBe('fn lib(): 1');
    write('saved.ista', 'fn saved(): 3');
    expect(reading.isCurrent()).toBe(true);
    write('lib.ista', 'fn lib(): 2');
    expect(reading.isCurrent()).toBe(false);
  });
});

describe('a reading of the disk', () => {
  it('is never current of a file too new to tell its next change in its tick', () => {
    const root = tempProject({ 'new.ista': '' });
    const reading = diskFiles.readings();
    reading.files.read(join(root, 'new.ista'));
    expect(reading.isCurrent()).toBe(false);
  });
});
