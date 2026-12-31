/**
 * The code of a page, for a test of the frame: a project held in memory, its files made and
 * changed as the web shell's are (`editedSource`) or only edited as `ista dev`'s (`diskSource`),
 * and a plain field in the editor's place that says which file it shows.
 */

import { stored, type View } from '@istalang/ista/playground';
import { createElement } from 'react';
import { codeFollowed } from '../../editor/marks/code-followed.ts';
import type { EditedSource } from '../frame.tsx';
import { type MainOpen, mainOpen } from '../places/main/main-open.ts';
import type { CodeLooked } from './code-looked.ts';
import { EditorShown, type Looked } from './editor-shown.test-kit.tsx';
import { foldersOf } from './explorer/file-tree.ts';
import { type FilesListed, isAtOrIn, movedPath, type ProjectFiles } from './project-files.ts';

/** A project of `files`, with no texts, its program `main.ista`. */
function filesHeld(
  files: readonly string[] = ['main.ista'],
): ProjectFiles & { readonly main: string } {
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

/** What a shell does with the code looked at, over `view`: the tabs follow it, and it is held to be drawn. */
function lookedOver(view: View, open: MainOpen) {
  const looked: Looked = stored<CodeLooked | undefined>(undefined);
  const follow = codeFollowed(view, open, { goTo: () => undefined, isTypedIn: () => false });
  return {
    looked,
    look: (code: CodeLooked) => {
      follow(code);
      if (code !== looked.get()) {
        looked.set(code);
      }
    },
  };
}

/** The code of a page editing a project of `files`, with whatever else `given` says of it. */
export function editedSource(
  files?: readonly string[],
  given: Partial<EditedSource> = {},
  view?: View,
): EditedSource {
  const project = filesHeld(files);
  const open = mainOpen(project.main);
  const over = view && lookedOver(view, open);
  return {
    editor: createElement(EditorShown, { open, over: over && { view, looked: over.looked } }),
    files: project,
    changes: project,
    open,
    look: over?.look ?? (() => undefined),
    save: () => Promise.resolve(undefined),
    ...given,
  };
}

/**
 * The code of a page editing the files a disk holds, which it neither makes nor deletes; over
 * `view`, it follows the run and draws its marks as a shell's editor does.
 */
export function diskSource(view?: View, given: Partial<EditedSource> = {}): EditedSource {
  const { changes: _, ...source } = editedSource(undefined, given, view);
  return source;
}
