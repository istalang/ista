/**
 * A project's files made, renamed and deleted by the person (project-files.ts), the tabs over the
 * code following (open-files.ts): a file made is opened to be typed in, one renamed keeps its
 * tab, one deleted has none.
 */

import type { SourceQuestion } from '../message/message.tsx';
import type { OpenFiles } from './open-files.ts';
import { isAtOrIn, movedPath, type ProjectFiles } from './project-files.ts';

/** What a person does to the files of a project. */
export interface FileChanges {
  readonly make: (path: string) => void;
  readonly makeFolder: (path: string) => void;
  readonly rename: (from: string, to: string) => void;
  readonly remove: (path: string) => void;
}

export function fileChanges(files: ProjectFiles, open: OpenFiles): FileChanges {
  return {
    make: (path) => {
      files.create(path);
      open.look(path);
      open.keep(path);
    },
    makeFolder: files.createFolder,
    rename: (from, to) => {
      files.rename(from, to);
      open.rename((file) => movedPath(file, from, to));
    },
    remove: (path) => {
      files.remove(path);
      open.gone((file) => isAtOrIn(file, path));
    },
  };
}

/** What is asked before the file or the folder at `path` is deleted, with its two answers. */
export function deleteQuestion(
  path: string,
  { get }: Pick<ProjectFiles, 'get'>,
  answer: (isDeleted: boolean) => void,
): SourceQuestion {
  const within = get().files.filter((file) => file !== path && isAtOrIn(file, path)).length;
  const files = within === 1 ? 'the file' : `the ${within} files`;
  return {
    words: `Delete ${path}${within === 0 ? '' : ` and ${files} in it`}? This can’t be undone.`,
    actions: [
      { title: `Delete ${path}`, tone: 'fail', press: () => answer(true) },
      { title: 'Keep it', tone: 'plain', press: () => answer(false) },
    ],
  };
}
