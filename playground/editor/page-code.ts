/**
 * The code of a page as either shell holds it: its project's files as the editor's documents, on
 * a language server, the tabs open over them, and the editor showing the one shown, which follows
 * what the page looks at. What differs between the shells is given: where the project lies, which
 * files are its own, how its language server is reached, and where a file the page holds no text
 * of is read.
 */

import type { View } from '@istalang/ista/playground';
import type { CodeLooked } from '../frame/code/code-looked.ts';
import { type MainOpen, mainOpen } from '../frame/places/main/main-open.ts';
import {
  type ClientTransport,
  type LanguageClient,
  languageClient,
} from './language/language-client.ts';
import { codeFollowed } from './marks/code-followed.ts';
import { editorMarks } from './marks/editor-marks.ts';
import {
  type ProjectDocuments,
  type ProjectHeld,
  type ProjectPlaced,
  projectDocuments,
} from './project-documents.ts';
import { type ShownFile, type ShownFrom, shownFile } from './shown-file.ts';

/** What a page's code is made of, which its shell gives. */
export interface CodeGiven extends ProjectPlaced, Pick<ShownFrom, 'isOwn' | 'read' | 'unread'> {
  /** The project as the page opens with it. */
  readonly held: ProjectHeld;
  /** The way to the language server. */
  readonly language: ClientTransport;
  /** The text of a file that is not the project's own, where the page holds one. */
  readonly textOf: (file: string) => string | undefined;
}

/** A page's code. */
export interface PageCode {
  readonly project: ProjectDocuments;
  readonly open: MainOpen;
  /** The editor's element, which fills where it is placed. */
  readonly place: HTMLElement;
  readonly editor: ShownFile;
  readonly client: LanguageClient;
}

/**
 * The code of a page: its project's files as documents, `held` first, the tabs over them, and the
 * editor showing the one shown, in an element of its own.
 */
export function pageCode({ held, language, textOf, ...given }: CodeGiven): PageCode {
  const { addresses } = given;
  const textAt = (address: string) => textOf(addresses.fileOf(address));
  const project = projectDocuments(held, given);
  const open = mainOpen(project.main);
  const place = document.createElement('div');
  place.className = 'h-full min-h-0 w-full';
  const editor = shownFile({ place, project, open, textAt, ...given });
  // After the documents: the client syncs those there are as it starts.
  return { project, open, place, editor, client: languageClient(language, textAt) };
}

/** Has the code follow what `view` looks at, the run's marks on the file shown. */
export function followed(view: View, { open, editor }: Pick<PageCode, 'open' | 'editor'>) {
  const marks = editorMarks(view, open, editor);
  const follow = codeFollowed(view, open, {
    goTo: (_file, { line, column }, focus) => editor.goTo({ lineNumber: line, column }, focus),
    isTypedIn: editor.isTypedIn,
  });
  return {
    look: (code: CodeLooked) => {
      follow(code);
      marks.look(code);
    },
    stop: marks.stop,
  };
}
