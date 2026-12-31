/**
 * The paths a program's code lies at, as the tree a person ticks them in (the canvas, Timeline
 * filter): what the page shows of the session's `PathsShown`.
 *
 * - **The paths are the build's own:** every module the compiler read for the program but its
 *   manifests, which are no code of it, by its canonical path; a package nested in another lies
 *   under it, as its mount is joined to its parent's (`/net/router:/lib/kit`), so the top items are the roots that program's
 *   `package.ista` and its mappings give, never a list of the page's. The package's own root is
 *   always one, first, with nothing built yet too.
 * - **An item stands for the modules under it:** ticked where all are shown, partly where some
 *   are, and a press shows them all unless all are shown already, which hides them.
 * - **The button says the top items with anything shown,** in the tree's order.
 */

import {
  type EventOf,
  isManifestModule,
  isPathShown,
  isUnderPath,
  type PathsShown,
  packageRoot,
  withPath,
} from '@istalang/ista/playground';
import { sourcesNamed } from '../../../kit/words/sites.ts';
import { byName } from '../../code/explorer/file-tree.ts';

/** How an item stands: all under it shown, a part, or none. */
export type Ticked = 'all' | 'part' | 'none';

/** An item of the tree as drawn, the items under one that is open right after it. */
export interface PathRow {
  readonly path: string;
  /** Its own part of the path, a top item's with its slash. */
  readonly name: string;
  readonly depth: number;
  readonly ticked: Ticked;
  /** None for an item with nothing under it. */
  readonly isOpen: boolean | undefined;
  /** The program's own code, the one top item said to be. */
  readonly isOwn: boolean;
}

/** The modules the page can name of `build` (kit's `sourcesNamed`: the build in use, else the project as read). */
export function modulesOf(build: EventOf<'build'> | undefined): readonly string[] {
  const named = sourcesNamed(build).find(({ files }) => files.length > 0);
  const modules = (named?.files ?? []).map(({ module }) => module);
  return [
    ...new Set(modules.filter((module) => module.startsWith('/') && !isManifestModule(module))),
  ];
}

/** Where a part of a path begins: at a `/`, with the `:` before it where a nested package's mount begins. */
const partStart = /:?\//gu;

/** `path` up to its last part: what it lies directly under, empty for a top item. */
const parentOf = (path: string): string =>
  path.slice(0, [...path.matchAll(partStart)].at(-1)?.index ?? 0);

/** Each path under which one of `modules` lies, the modules themselves among them. */
const itemsOf = (modules: readonly string[]): readonly string[] => [
  ...new Set(
    [packageRoot, ...modules].flatMap((module) => [
      ...[...module.matchAll(partStart)].slice(1).map(({ index }) => module.slice(0, index)),
      module,
    ]),
  ),
];

const isTop = (path: string): boolean => parentOf(path) === '';

function tickedOf(path: string, modules: readonly string[], paths: PathsShown): Ticked {
  const under = modules.filter((module) => isUnderPath(module, path));
  // An item with no module under it (the package's root, nothing built) stands as its path does.
  const shown = (under.length > 0 ? under : [path]).filter((each) => isPathShown(paths, each));
  if (shown.length === 0) {
    return 'none';
  }
  return shown.length < Math.max(1, under.length) ? 'part' : 'all';
}

/** The top items of `modules`' tree in order: the program's own first, then by name. */
const topsOf = (items: readonly string[]): readonly string[] =>
  items
    .filter(isTop)
    .sort(
      (one, other) =>
        Number(other === packageRoot) - Number(one === packageRoot) || byName.compare(one, other),
    );

/** The tree of `modules` as drawn with the items `opened` open, each standing as `paths` says. */
export function pathRows(
  modules: readonly string[],
  paths: PathsShown,
  opened: readonly string[],
): readonly PathRow[] {
  const items = itemsOf(modules);
  const under = (path: string) =>
    items.filter((each) => parentOf(each) === path).sort(byName.compare);
  const rows = (path: string, depth: number): PathRow[] => {
    const below = under(path);
    const isOpen = below.length === 0 ? undefined : opened.includes(path);
    return [
      {
        path,
        name: depth === 0 ? path : path.slice(path.lastIndexOf('/') + 1),
        depth,
        ticked: tickedOf(path, modules, paths),
        isOpen,
        isOwn: path === packageRoot,
      },
      ...(isOpen === true ? below.flatMap((each) => rows(each, depth + 1)) : []),
    ];
  };
  return topsOf(items).flatMap((top) => rows(top, 0));
}

/** `paths` after a press on the tick of `row`: all under it shown, or hidden where all were. */
export const pressed = (paths: PathsShown, { path, ticked }: PathRow): PathsShown =>
  withPath(paths, path, ticked !== 'all');

/** The top items of `modules` with anything `paths` shows, as the button names them; none with none. */
export const topsShown = (modules: readonly string[], paths: PathsShown): readonly string[] =>
  topsOf(itemsOf(modules)).filter((top) => tickedOf(top, modules, paths) !== 'none');
