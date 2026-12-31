/**
 * The code of a page as either shell holds it: its project's files as the editor's documents, on
 * a language server, the tabs open over them, and the editor showing the one shown, which follows
 * what the page looks at, the run's marks on its lines. What differs between the shells is given:
 * where the project lies, which files are its own, how its language server is reached, and the
 * texts the page itself holds of files that are not the project's.
 *
 * - **A file the page holds no text of is read of the session,** as the build in use read it
 *   (`sourceRead`), failing with why the session refused it: the one shown, and one a definition gone to lies in, which
 *   the language client needs a document of before it reads the reply.
 * - **Never a file of the project's own:** it has its document, or it is no more, and the
 *   build's text at its address would be a second document where the project makes its own.
 */

import { listeners, refusalOf, resultOf, type View } from '@istalang/ista/playground';
import type { CodeLooked } from '../frame/code/code-looked.ts';
import { type MainOpen, mainOpen } from '../frame/places/main/main-open.ts';
import type { EditorHeld } from './editor-place.tsx';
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
export interface CodeGiven extends ProjectPlaced, Pick<ShownFrom, 'isOwn'> {
  readonly view: View;
  /** The project as the page opens with it. */
  readonly held: ProjectHeld;
  /** The way to the language server. */
  readonly language: ClientTransport;
  /** The text of a file that is not the project's own, where the page holds one; no page must. */
  readonly textOf?: (file: string) => string | undefined;
}

/** A page's code: what holds its editor, and the parts a shell builds its own doing on. */
export interface PageCode extends EditorHeld {
  readonly project: ProjectDocuments;
  readonly open: MainOpen;
  /** The editor, showing the file the tabs show. */
  readonly shown: ShownFile;
  readonly client: LanguageClient;
  /** Shows the code as the page looks at it: its marks, and the line it stands on. */
  readonly look: (code: CodeLooked) => void;
  /** Tells whoever hears `onUnread` what of the code could not be read. */
  readonly unread: (why: string) => void;
  readonly dispose: () => void;
}

/** The text of `file` as the build in use of `view`'s session read it; fails saying why it has none. */
async function sourceRead(view: View, file: string): Promise<string> {
  const answer = await view.send({ kind: 'source', file });
  const source = resultOf(answer);
  if (source === undefined) {
    throw new Error(refusalOf(answer) ?? 'The playground was restarted.');
  }
  return source.text;
}

/**
 * The code of a page: its project's files as documents, `held` first, the tabs over them, and the
 * editor showing the one shown, in an element of its own.
 */
export function pageCode({ view, held, language, textOf, ...given }: CodeGiven): PageCode {
  const { addresses, isOwn } = given;
  const unread = listeners<[why: string]>();
  const read = (file: string) => sourceRead(view, file);
  const heldText = (address: string) => textOf?.(addresses.fileOf(address));
  const project = projectDocuments(held, given);
  const open = mainOpen(project.main);
  const place = document.createElement('div');
  place.className = 'h-full min-h-0 w-full';
  const shown = shownFile({
    place,
    project,
    open,
    textAt: heldText,
    read,
    unread: unread.tell,
    ...given,
  });
  // After the documents: the client syncs those there are as it starts.
  const client = languageClient(language, (address) => {
    const file = addresses.fileOf(address);
    const text = isOwn(file) ? undefined : heldText(address);
    return text !== undefined || isOwn(file)
      ? Promise.resolve(text)
      : read(file).catch(() => undefined);
  });
  const marks = editorMarks(view, open, shown);
  const follow = codeFollowed(view, open, {
    goTo: (_file, { line, column }, focus) => shown.goTo({ lineNumber: line, column }, focus),
    isTypedIn: shown.isTypedIn,
  });
  return {
    view,
    editor: place,
    onUnread: unread.listen,
    unread: unread.tell,
    project,
    open,
    shown,
    client,
    look: (code) => {
      follow(code);
      marks.look(code);
    },
    dispose: () => {
      marks.stop();
      shown.dispose();
      project.dispose();
    },
  };
}
