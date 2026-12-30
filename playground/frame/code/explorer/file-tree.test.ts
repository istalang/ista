/** The explorer's tree: a project's paths as folders and files, and each library's from its own folder. */

import type { BuildShown } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { fileTree, foldersOf, librariesOf, type TreeNode } from './file-tree.ts';

/** A tree in brief: a folder as its name over what it holds, a file as what the page names it. */
const brief = (nodes: readonly TreeNode[]): readonly unknown[] =>
  nodes.map((node) => (node.kind === 'file' ? node.file : { [node.path]: brief(node.within) }));

describe('the tree of a project', () => {
  it('has folders before files, each by name', () => {
    expect(
      brief(fileTree(['main.ista', 'orders/buy.ista', 'a.ista', 'orders/lines/line.ista'])),
    ).toEqual([
      { orders: [{ 'orders/lines': ['orders/lines/line.ista'] }, 'orders/buy.ista'] },
      'a.ista',
      'main.ista',
    ]);
  });

  it('has a folder with no file in it', () => {
    expect(brief(fileTree(['main.ista', 'b/x.ista'], ['b/empty', 'b', 'c']))).toEqual([
      { b: [{ 'b/empty': [] }, 'b/x.ista'] },
      { c: [] },
      'main.ista',
    ]);
  });

  it('names every folder of a file', () => {
    expect(foldersOf('a/b/c.ista')).toEqual(['a', 'a/b']);
    expect(foldersOf('main.ista')).toEqual([]);
  });
});

describe('the libraries of a build', () => {
  it('are sections of their own, each file from the library’s own folder', () => {
    const file = (path: string, module: string) => ({
      path,
      module,
      changed: false,
      library: true as const,
    });
    const build = {
      number: 1,
      main: undefined,
      interface: {
        packages: { '/lib/orm': { version: '0.1.0' }, '/lib/kit': { version: '2.0.0' } },
      },
      files: [
        { path: 'main.ista', module: '/pkg/main', changed: false },
        file('../library/schema/table.ista', '/lib/orm/schema/table'),
        file('../library/orm.ista', '/lib/orm/orm'),
        file('vendor/kit/jobs/run.ista', '/lib/kit/jobs/run'),
      ],
    } as unknown as BuildShown;
    expect(librariesOf(build).map(({ words, files }) => [words, brief(files)])).toEqual([
      ['library kit 2.0.0', ['vendor/kit/jobs/run.ista']],
      ['library orm 0.1.0', [{ schema: ['../library/schema/table.ista'] }, '../library/orm.ista']],
    ]);
  });
});
