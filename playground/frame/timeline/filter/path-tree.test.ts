/** The tree of a program's paths: its items from the build's own modules, ticked as the paths shown say. */

import { type EventOf, ownCodeShown, type PathsShown, withPath } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { modulesOf, pathRows, pressed, topsShown } from './path-tree.ts';

const modules = [
  '/pkg/main',
  '/pkg/shop/items',
  '/vendor/orm/sql',
  '/vendor/orm/schema',
  '/std/time',
  '/std/log',
];

const arrows = new Map([
  [undefined, ''],
  [true, 'v '],
  [false, '> '],
]);

/** Each row as `ticked name`, indented by its depth. */
const drawn = (paths: PathsShown, opened: readonly string[] = []) =>
  pathRows(modules, paths, opened).map(
    ({ name, depth, ticked, isOpen }) =>
      `${'  '.repeat(depth)}${arrows.get(isOpen)}${name}: ${ticked}`,
  );

const rowOf = (paths: PathsShown, path: string, opened: readonly string[]) => {
  const row = pathRows(modules, paths, opened).find((each) => each.path === path);
  if (row === undefined) {
    throw new Error(`No row of ${path}`);
  }
  return row;
};

describe('the tree of a program’s paths', () => {
  it('has the roots the build’s modules lie under as its top items, the program’s own first and ticked alone', () => {
    expect(drawn(ownCodeShown)).toEqual(['> /pkg: all', '> /std: none', '> /vendor: none']);
    expect(topsShown(modules, ownCodeShown)).toEqual(['/pkg']);
  });

  it('lists under an open item what lies under it, by name', () => {
    expect(drawn(ownCodeShown, ['/vendor', '/vendor/orm', '/pkg'])).toEqual([
      'v /pkg: all',
      '  main: all',
      '  > shop: all',
      '> /std: none',
      'v /vendor: none',
      '  v orm: none',
      '    schema: none',
      '    sql: none',
    ]);
  });

  it('ticks an item in part where only some under it are shown, and a press on it shows them all', () => {
    const opened = ['/vendor', '/vendor/orm'];
    const one = pressed(ownCodeShown, rowOf(ownCodeShown, '/vendor/orm/sql', opened));
    expect(drawn(one, opened).slice(2)).toEqual([
      'v /vendor: part',
      '  v orm: part',
      '    schema: none',
      '    sql: all',
    ]);
    expect(topsShown(modules, one)).toEqual(['/pkg', '/vendor']);
    const all = pressed(one, rowOf(one, '/vendor', opened));
    expect(drawn(all, opened).slice(2)).toEqual([
      'v /vendor: all',
      '  v orm: all',
      '    schema: all',
      '    sql: all',
    ]);
    // Shown in full, a press hides it with all under it.
    expect(pressed(all, rowOf(all, '/vendor', opened))).toEqual(ownCodeShown);
  });

  it('stands by its modules alone: with each under an item hidden it is not ticked, with each shown it is', () => {
    const none = ['/pkg/main', '/pkg/shop/items'].reduce(
      (paths, module) => withPath(paths, module, false),
      ownCodeShown,
    );
    expect(drawn(none)[0]).toBe('> /pkg: none');
    expect(topsShown(modules, none)).toEqual([]);
    const each = ['/vendor/orm/sql', '/vendor/orm/schema'].reduce(
      (paths, module) => withPath(paths, module, true),
      none,
    );
    expect(drawn(each)).toEqual(['> /pkg: none', '> /std: none', '> /vendor: all']);
  });

  it('lists a package nested in another under it, ticked and hidden with it', () => {
    const nested = ['/pkg/main', '/net/router/routes', '/net/router:/lib/kit/api'];
    const rows = (paths: PathsShown) =>
      pathRows(nested, paths, ['/net', '/net/router', '/net/router:/lib']).map(
        ({ path, name, depth, ticked }) => `${depth} ${name} ${ticked} ${path}`,
      );
    expect(rows(withPath(ownCodeShown, '/net/router', true))).toEqual([
      '0 /pkg all /pkg',
      '0 /net all /net',
      '1 router all /net/router',
      '2 lib all /net/router:/lib',
      '3 kit all /net/router:/lib/kit',
      '2 routes all /net/router/routes',
    ]);
    expect(rows(ownCodeShown)[2]).toBe('1 router none /net/router');
  });

  it('names no top item with nothing ticked', () => {
    expect(topsShown(modules, withPath(ownCodeShown, '/pkg', false))).toEqual([]);
  });

  it('reads the modules of the build in use, its manifests left out, and has the program’s own root with none', () => {
    const build = {
      taken: {
        files: [
          { path: 'main.ista', module: '/pkg/main' },
          { path: 'package.ista', module: '/pkg/package' },
          { path: 'package-lock.ista', module: '/pkg/package-lock' },
          { path: 'orm/package.ista', module: '/vendor/orm/package' },
          { path: 'orm/sql.ista', module: '/vendor/orm/sql' },
        ],
        interface: {
          packages: { '/pkg': { version: '1.0.0' }, '/vendor/orm': { version: '0.1.0' } },
        },
      },
    } as unknown as EventOf<'build'>;
    expect(modulesOf(build)).toEqual(['/pkg/main', '/vendor/orm/sql']);
    expect(pathRows(modulesOf(undefined), ownCodeShown, []).map(({ path }) => path)).toEqual([
      '/pkg',
    ]);
  });
});
