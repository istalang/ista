/**
 * What a person does to the files of an edited project from the explorer: what is being named and
 * why a name is refused (file-names.ts), and what is asked to be deleted. The tree asks for each
 * (explorer-tree.tsx), and the files change by it (../file-changes.ts).
 */

import { usePageState } from '../../../kit/page-state.ts';
import type { FileChanges } from '../file-changes.ts';
import type { FilesListed } from '../project-files.ts';
import { fileNameOf, whyNotAt } from './file-names.ts';
import { foldersOf } from './file-tree.ts';

/** What a name is being typed for: something new in a folder (the root is empty), or what has one. */
export interface Naming {
  readonly what: 'file' | 'folder' | 'rename';
  readonly at: string;
}

/** What is done to a tree whose project is edited. */
export interface TreeEditing {
  /** Whether what lies at `path` may be renamed or deleted: anything but the program's own file. */
  readonly mayChange: (path: string) => boolean;
  readonly naming: Naming | undefined;
  readonly ask: (naming: Naming | undefined) => void;
  /** Why what `naming` is for may not be called so. */
  readonly whyNot: (naming: Naming, typed: string) => string | undefined;
  readonly named: (naming: Naming, typed: string) => void;
  readonly remove: (path: string) => void;
}

/** What the explorer changes, where the page edits the project. */
export interface ExplorerEdits {
  readonly main: string | undefined;
  readonly listed: FilesListed;
  readonly changes: FileChanges;
  /** Asks before the file or the folder at a path is deleted. */
  readonly askDelete: (path: string) => void;
}

/** `folder` with what is named in it: the root's is the name alone. */
const inFolder = (folder: string, name: string): string =>
  folder === '' ? name : `${folder}/${name}`;

/** Where what is `typed` for `naming` would lie. */
function pathOf({ what, at }: Naming, typed: string, { files }: FilesListed): string {
  if (what !== 'rename') {
    return inFolder(at, what === 'file' ? fileNameOf(typed) : typed);
  }
  const folder = foldersOf(at).at(-1) ?? '';
  return inFolder(folder, files.includes(at) ? fileNameOf(typed) : typed);
}

/** The naming and the deleting of a project's files, as its tree asks for them. */
export function useEditing(
  edits: ExplorerEdits | undefined,
  unfold: (folder: string) => void,
): TreeEditing | undefined {
  const [naming, setNaming] = usePageState<Naming | undefined>('files:naming', undefined);
  if (edits === undefined) {
    return undefined;
  }
  const { main, listed, changes, askDelete } = edits;
  return {
    mayChange: (path) => path !== main,
    naming,
    ask: (asked) => {
      if (asked !== undefined && asked.what !== 'rename' && asked.at !== '') {
        unfold(asked.at);
      }
      setNaming(asked);
    },
    whyNot: (asked, typed) => {
      const others = [...listed.files, ...listed.files.flatMap(foldersOf), ...listed.folders];
      return whyNotAt(
        pathOf(asked, typed, listed),
        // Its own name in other capitals is another name for it.
        others.filter((each) => asked.what !== 'rename' || each !== asked.at),
      );
    },
    named: (asked, typed) => {
      const path = pathOf(asked, typed, listed);
      setNaming(undefined);
      if (asked.what === 'rename') {
        changes.rename(asked.at, path);
      } else if (asked.what === 'folder') {
        changes.makeFolder(path);
      } else {
        changes.make(path);
      }
      for (const folder of foldersOf(path)) {
        unfold(folder);
      }
    },
    remove: askDelete,
  };
}
