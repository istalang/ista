/**
 * The code of a page that edits it, for a test of the frame: a project held in memory, its files
 * made and changed as the web shell's are, and a plain field in the editor's place that says which
 * file it shows.
 */

import { stored } from '@istalang/ista/playground';
import { createElement } from 'react';
import type { EditedSource } from '../frame.tsx';
import { mainOpen } from '../places/main/main-open.ts';
import { EditorShown } from './editor-shown.test-kit.tsx';
import { foldersOf } from './explorer/file-tree.ts';
import { type FilesListed, isAtOrIn, movedPath, type ProjectFiles } from './project-files.ts';

/** A project of `files`, with no texts, its program `main.ista`. */
function filesHeld(files: readonly string[] = ['main.ista']): ProjectFiles {
  const { get, set, subscribe } = stored<FilesListed>({ files, folders: [] });
  return {
    get,
    subscribe,
    main: 'main.ista',
    create: (path) => set({ ...get(), files: [...get().files, path] }),
    createFolder: (path) => set({ ...get(), folders: [...get().folders, path] }),
    rename: (from, to) =>
      set({
        files: get().files.map((path) => movedPath(path, from, to)),
        folders: get().folders.map((path) => movedPath(path, from, to)),
      }),
    remove: (path) =>
      set({
        files: get().files.filter((each) => !isAtOrIn(each, path)),
        folders: [...get().folders.filter((each) => !isAtOrIn(each, path)), ...foldersOf(path)],
      }),
  };
}

/** The code of a page editing a project of `files`, with whatever else `given` says of it. */
export function editedSource(
  files?: readonly string[],
  given: Partial<EditedSource> = {},
): EditedSource {
  const project = filesHeld(files);
  const open = mainOpen(project.main);
  return {
    editor: createElement(EditorShown, { open }),
    files: project,
    open,
    look: () => undefined,
    ...given,
  };
}
