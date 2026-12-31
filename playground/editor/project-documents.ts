/**
 * The files of the project a page edits, each a document of the editor's:
 * a Monaco model at its address (document-addresses.ts), which the language client
 * tells the server of as it is made, edited and let go of. So the models are the project, and a
 * file made, renamed or deleted reaches the server and the build as an edit does.
 *
 * - **Every file has its document from the start,** opened in a tab or not: a build is of all of
 *   them, and each keeps its own undo.
 * - **A file renamed is another document,** as its address is: its text goes with it, its undo
 *   does not.
 * - **A folder is a part of its files' paths,** so one with none left in it is kept by its name.
 * - A document of no file here (a library's, a std module's) is not the project's: others make it
 *   and show it read only.
 */

import { listeners, stored } from '@istalang/ista/playground';
import { editor as monacoEditor, Uri } from 'monaco-editor';
import { foldersOf } from '../frame/code/explorer/file-tree.ts';
import {
  type FilesListed,
  isAtOrIn,
  movedPath,
  type ProjectFiles,
} from '../frame/code/project-files.ts';
import type { DocumentAddresses } from './document-addresses.ts';
import { languageId, registerLanguage } from './language/language-id.ts';

/** A project as it is kept and as an example gives it: each file's text, and its empty folders. */
export interface ProjectHeld {
  readonly files: Readonly<Record<string, string>>;
  readonly folders: readonly string[];
}

/** The project's files, with the documents they are. */
export interface ProjectDocuments extends ProjectFiles {
  /** The document of the file at `path`; none where the project has no such file. */
  readonly documentOf: (path: string) => monacoEditor.ITextModel | undefined;
  /** The project as it stands. */
  readonly held: () => ProjectHeld;
  /** Puts `held` in place of every file there is. */
  readonly replace: (held: ProjectHeld) => void;
  /**
   * The file at `path` holds `text`, made where there is none: the page's doing, no person's
   * edit. The text as its document holds it, which reads a line's end and a byte order mark its own way.
   */
  readonly put: (path: string, text: string) => string;
  /** Calls `changed` after each change to a text or to which files there are. */
  readonly onChange: (changed: () => void) => () => void;
  /** Calls `edited` with the path of a file the person edited; a text set whole is the page's. */
  readonly onEdited: (edited: (path: string) => void) => () => void;
  readonly dispose: () => void;
}

/** The document of each file, by its path: made, let go of, and heard as either its text or the person changes it. */
function documentsByPath({ documentOf }: DocumentAddresses) {
  const documents = new Map<string, monacoEditor.ITextModel>();
  const changed = listeners();
  const edited = listeners<[path: string]>();
  const open = (path: string, text: string) => {
    const at = Uri.parse(documentOf(path));
    // The project's addresses are its own: a document another made there while it had no such
    // file (a file gone from the disk, shown as the build read it) gives way to the file's.
    monacoEditor.getModel(at)?.dispose();
    const document = monacoEditor.createModel(text, languageId, at);
    document.onDidChangeContent(({ isFlush }) => {
      if (!isFlush) {
        edited.tell(path);
      }
      changed.tell();
    });
    documents.set(path, document);
  };
  return {
    documents,
    changed,
    edited,
    open,
    /** The file at `path` holds `text`: one there already keeps its document, its text all that is another's. */
    hold: (path: string, text: string) => {
      const document = documents.get(path);
      if (document === undefined) {
        open(path, text);
      } else if (document.getValue() !== text) {
        document.setValue(text);
      }
    },
    close: (path: string) => {
      documents.get(path)?.dispose();
      documents.delete(path);
    },
    /** The files at `path`, and beneath it where a folder is. */
    at: (path: string) => [...documents.keys()].filter((each) => isAtOrIn(each, path)),
  };
}

/** Where a project's documents are, and which of its files stays: its program's, where it names one. */
export interface ProjectPlaced {
  readonly main: string | undefined;
  readonly addresses: DocumentAddresses;
}

/** The documents of the project `held`, placed as `placed` says. */
export function projectDocuments(
  held: ProjectHeld,
  { main, addresses }: ProjectPlaced,
): ProjectDocuments {
  registerLanguage();
  const { documents, changed, edited, open, hold, close, at } = documentsByPath(addresses);
  const listed = stored<FilesListed>({ files: [], folders: [] });
  /** The files there are now, with `folders`: the list the explorer reads. */
  const list = (folders: readonly string[]) => {
    listed.set({ files: [...documents.keys()], folders: [...new Set(folders)] });
    changed.tell();
  };
  const project: ProjectDocuments = {
    get: listed.get,
    subscribe: listed.subscribe,
    main,
    documentOf: (path) => documents.get(path),
    held: () => ({
      files: Object.fromEntries(
        [...documents].map(([path, document]) => [path, document.getValue()]),
      ),
      folders: listed.get().folders,
    }),
    replace: ({ files, folders }) => {
      for (const path of [...documents.keys()].filter((each) => !Object.hasOwn(files, each))) {
        close(path);
      }
      for (const [path, text] of Object.entries(files)) {
        hold(path, text);
      }
      list(folders);
    },
    put: (path, text) => {
      hold(path, text);
      list(listed.get().folders);
      return documents.get(path)?.getValue() ?? text;
    },
    create: (path) => {
      open(path, '');
      list(listed.get().folders);
    },
    createFolder: (path) => list([...listed.get().folders, path]),
    rename: (from, to) => {
      for (const path of at(from)) {
        const text = documents.get(path)?.getValue() ?? '';
        close(path);
        open(movedPath(path, from, to), text);
      }
      list(listed.get().folders.map((path) => movedPath(path, from, to)));
    },
    remove: (path) => {
      at(path).forEach(close);
      // The folder it lay in stays, as a disk's would.
      const left = listed.get().folders.filter((each) => !isAtOrIn(each, path));
      list([...left, ...foldersOf(path)]);
    },
    onChange: changed.listen,
    onEdited: edited.listen,
    dispose: () => {
      listed.clear();
      [...documents.keys()].forEach(close);
    },
  };
  project.replace(held);
  return project;
}
