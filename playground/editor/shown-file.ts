/**
 * The file the page's editor shows: the one the tabs show (../frame/places/main/main-open.ts),
 * as its document. The tabs say which, and the editor follows; a definition gone to in another file
 * looks at that file's tab, as a press on it does.
 *
 * - **A file of the project is edited in it,** and edited by hand its tab is kept.
 * - **Any other is read only:** a library's, its text the one its example gives, which is what is
 *   built, and any the page holds no text of, a std module's: read of the session as it is first
 *   shown, unless the language client made its document first (language/language-client.ts).
 *   Until it is read the editor is empty, and what was gone to in it is gone to then. A library's
 *   is the language server's document too, so it is coloured and hovered as the project's are; it
 *   is let go of as another example's files take its place.
 */

import { thrownMessage } from '@istalang/ista/playground';
import { type IPosition, editor as monacoEditor, Uri } from 'monaco-editor';
import type { MainOpen } from '../frame/places/main/main-open.ts';
import type { DocumentAddresses } from './document-addresses.ts';
import { languageId } from './language/language-id.ts';
import type { ProjectDocuments } from './project-documents.ts';
import { type IstaEditor, istaEditor } from './widget/ista-editor.ts';

/** The page's editor following its tabs. */
export interface ShownFile
  extends Pick<IstaEditor, 'isTypedIn' | 'mark' | 'margin' | 'onShown' | 'shown'> {
  /** Goes to `at` of the file shown; `focus` puts the caret there. */
  readonly goTo: (at: IPosition, focus: boolean) => void;
  /** Lets go of the documents of files that are not the project's: one shown is read again. */
  readonly forgetOthers: () => void;
  readonly dispose: () => void;
}

/** What the editor shows, and where it stands. */
export interface ShownFrom {
  readonly place: HTMLElement;
  readonly project: ProjectDocuments;
  readonly open: MainOpen;
  readonly addresses: DocumentAddresses;
  /**
   * Whether `file` is one of the project's own, which the page holds the text of while there is
   * one: with no document it was renamed or deleted, and the build's text of it is old.
   */
  readonly isOwn: (file: string) => boolean;
  /** The text of the document at an address that is not the project's. */
  readonly textAt: (address: string) => string | undefined;
  /**
   * The text of the file `file` as the build in use read it, of one the page holds no text of;
   * fails saying why where it has none.
   */
  readonly read: (file: string) => Promise<string>;
  /** Told why a file shown was not read: the editor stays empty, and the page says it. */
  readonly unread: (why: string) => void;
}

/**
 * The files the page holds no text of, each `read` once as it is first shown and made a document
 * of, which `isRead` is told if it is still shown; a place gone to in one meanwhile is gone to then.
 */
function filesRead(
  read: ShownFrom['read'],
  seams: Pick<IstaEditor, 'goTo'> &
    Pick<ShownFrom, 'unread'> &
    Pick<DocumentAddresses, 'documentOf'> & {
      readonly isShown: (file: string) => boolean;
      readonly isRead: () => void;
    },
) {
  const asked = new Set<string>();
  let meant: { readonly file: string; readonly at: IPosition; readonly focus: boolean } | undefined;
  return {
    bring: async (file: string) => {
      if (asked.has(file)) {
        return;
      }
      asked.add(file);
      const text = await read(file)
        .catch((error: unknown) => {
          seams.unread(thrownMessage(error));
        })
        .finally(() => asked.delete(file));
      if (text === undefined) {
        return;
      }
      const at = Uri.parse(seams.documentOf(file));
      if (monacoEditor.getModel(at) === null) {
        monacoEditor.createModel(text, languageId, at);
      }
      if (seams.isShown(file)) {
        seams.isRead();
        if (meant?.file === file) {
          seams.goTo(meant.at, meant.focus);
        }
      }
    },
    goTo: (file: string | undefined, at: IPosition, focus: boolean) => {
      if (file !== undefined && asked.has(file)) {
        meant = { file, at, focus };
      } else {
        seams.goTo(at, focus);
      }
    },
  };
}

/** An editor showing the file `open` shows. */
export function shownFile({
  place,
  project,
  open,
  addresses: { documentOf: addressOf, fileOf },
  isOwn,
  textAt,
  read,
  unread,
}: ShownFrom): ShownFile {
  const editor = istaEditor(place, (address) => open.look(fileOf(address)));
  /** The document of `file`, one that is not the project's made of its text as it is first shown. */
  const documentOf = (file: string) => {
    const address = addressOf(file);
    const at = Uri.parse(address);
    const own = project.documentOf(file) ?? monacoEditor.getModel(at);
    const text = own === null ? textAt(address) : undefined;
    return own ?? (text === undefined ? undefined : monacoEditor.createModel(text, languageId, at));
  };
  const reading = filesRead(read, {
    isShown: (file) => open.get().shown === file,
    isRead: () => follow(),
    unread,
    documentOf: addressOf,
    goTo: editor.goTo,
  });
  const follow = () => {
    const { shown } = open.get();
    const document = shown === undefined ? undefined : documentOf(shown);
    editor.show(document, shown !== undefined && project.documentOf(shown) !== undefined);
    if (shown !== undefined && document === undefined && !isOwn(shown)) {
      reading.bring(shown);
    }
  };
  follow();
  const stops = [
    open.subscribe(follow),
    // A file made or renamed has another document under the name its tab goes by.
    project.subscribe(follow),
    project.onEdited(open.keep),
  ];
  return {
    isTypedIn: editor.isTypedIn,
    mark: editor.mark,
    margin: editor.margin,
    shown: editor.shown,
    onShown: editor.onShown,
    goTo: (at, focus) => reading.goTo(open.get().shown, at, focus),
    forgetOthers: () => {
      // The root's own address: every file of a project and of what it links has its scheme.
      const { scheme } = Uri.parse(addressOf(''));
      for (const model of monacoEditor.getModels()) {
        const file = fileOf(model.uri.toString(true));
        if (model.uri.scheme === scheme && project.documentOf(file) !== model) {
          model.dispose();
        }
      }
      follow();
    },
    dispose: () => {
      for (const stop of stops) {
        stop();
      }
      editor.dispose();
    },
  };
}
