/**
 * The files the explorer lists (explorer.tsx), as a tree of folders:
 * folders first, then files, each by name, as VS Code orders them.
 *
 * - **A folder is a part of its files' paths,** as a project held in memory has it; one a person
 *   made with no file in it yet is given beside them.
 * - **A library's files are named from the library's own folder,** the deepest that holds them
 *   all: where it lies beside the project (`../library/`) is no part of what it is, nor is the
 *   `std:` of a std module's document.
 */

import { isOfLibrary, type ProjectShown } from '@istalang/ista/playground';
import { libraryWords } from '../../../kit/words/library-words.ts';
import { fileName } from '../../../kit/words/sites.ts';

interface TreeFile {
  readonly kind: 'file';
  readonly name: string;
  /** The file as the page names it (../../places/main/main-open.ts). */
  readonly file: string;
}

export interface TreeFolder {
  readonly kind: 'folder';
  readonly name: string;
  /** The folder's path from the tree's root. */
  readonly path: string;
  readonly within: readonly TreeNode[];
}

export type TreeNode = TreeFile | TreeFolder;

/** Where a node lies in its project: a file as the page names it, a folder by its path. */
export const placeOf = (node: TreeNode): string => (node.kind === 'folder' ? node.path : node.file);

/** A library the program links: what it is said to be, and its files. */
export interface LibraryFiles {
  readonly words: string;
  readonly files: readonly TreeNode[];
}

/** A file to list: where it stands in the tree, and what the page names it. */
interface Listed {
  readonly path: string;
  readonly file: string;
}

/** The order of names in the page's trees: a number in one by its value, case apart. */
export const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const first = (path: string): string => path.slice(0, path.indexOf('/'));

/** The tree of `listed` and the folders at `folders`, all under the folder at `under`. */
function treeUnder(
  under: string,
  listed: readonly Listed[],
  folders: readonly string[],
): readonly TreeNode[] {
  const inFolders = listed.filter(({ path }) => path.includes('/'));
  const names = new Set([
    ...inFolders.map(({ path }) => first(path)),
    ...folders.map((path) => (path.includes('/') ? first(path) : path)),
  ]);
  const beneath = <Item>(name: string, items: readonly Item[], pathOf: (item: Item) => string) =>
    items.filter((item) => pathOf(item).startsWith(`${name}/`));
  return [
    ...[...names].sort(byName.compare).map((name): TreeFolder => {
      const path = `${under}${name}`;
      return {
        kind: 'folder',
        name,
        path,
        within: treeUnder(
          `${path}/`,
          beneath(name, inFolders, (each) => each.path).map((each) => ({
            ...each,
            path: each.path.slice(name.length + 1),
          })),
          beneath(name, folders, (each) => each).map((each) => each.slice(name.length + 1)),
        ),
      };
    }),
    ...listed
      .filter(({ path }) => !path.includes('/'))
      .sort((one, other) => byName.compare(one.path, other.path))
      .map(({ path, file }): TreeFile => ({ kind: 'file', name: path, file })),
  ];
}

/** The tree of a project's own `files`, and its `folders`, which may hold none. */
export const fileTree = (
  files: readonly string[],
  folders: readonly string[] = [],
): readonly TreeNode[] =>
  treeUnder(
    '',
    files.map((file) => ({ path: file, file })),
    folders,
  );

/** The deepest folder holding every one of `files`, its slash with it; the root's is empty. */
function folderOfAll(files: readonly string[]): string {
  const [one = '', ...others] = files.map((file) =>
    file.slice(0, file.length - fileName(file).length),
  );
  return others.reduce((shared, folder) => {
    let held = shared;
    while (!folder.startsWith(held)) {
      held = held.slice(0, held.lastIndexOf('/', held.length - 2) + 1);
    }
    return held;
  }, one);
}

/** The libraries whose files `project` lists, each by its name. */
export function librariesOf(project: ProjectShown | undefined): readonly LibraryFiles[] {
  const byLibrary = Map.groupBy(
    (project?.files ?? []).filter(({ module }) => isOfLibrary(module)),
    ({ module }) => libraryWords(module, project),
  );
  return [...byLibrary]
    .sort(([one], [other]) => byName.compare(one, other))
    .map(([words, held]) => {
      const files = held.map(({ path }) => path);
      const folder = folderOfAll(files);
      return {
        words,
        files: treeUnder(
          '',
          files.map((file) => ({ path: file.slice(folder.length), file })),
          [],
        ),
      };
    });
}

/** The files of `project` that are its own, no library's. */
export const ownFiles = (project: ProjectShown | undefined): readonly string[] =>
  (project?.files ?? []).flatMap(({ path, module }) => (isOfLibrary(module) ? [] : [path]));

/** Every folder a file at `file` lies in, the outermost first. */
export const foldersOf = (file: string): readonly string[] =>
  file
    .split('/')
    .slice(0, -1)
    .map((_, at, parts) => parts.slice(0, at + 1).join('/'));
