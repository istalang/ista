/**
 * The file the page's editor shows: the one the tabs show (../../frame/code/open-files.ts), as
 * its document. The tabs say which, and the editor follows; a definition gone to in another
 * file looks at that file's tab, as a press on it does.
 *
 * - **A file of the project is edited in it,** and edited by hand its tab is kept.
 * - **Any other is read only:** a library's, its text the one its example gives, which is what is
 *   built, and a std module's, whose document the language client made as it was gone to
 *   (language/language-client.ts). A library's is the language server's document too, so it is
 *   coloured and hovered as the project's are; it is let go of as another example's files take its
 *   place.
 */

import { type IPosition, editor as monacoEditor, Uri } from 'monaco-editor';
import type { OpenFiles } from '../../frame/code/open-files.ts';
import { fileOfDocument, projectDocument } from '../session/workspace-document.ts';
import { type IstaEditor, istaEditor } from './ista-editor.ts';
import { languageId } from './language/language-id.ts';
import type { ProjectDocuments } from './project-documents.ts';

/** The page's editor following its tabs. */
export interface ShownFile
  extends Pick<IstaEditor, 'isTypedIn' | 'mark' | 'margin' | 'onShown' | 'shown'> {
  /** Goes to `at` of `file`, its tab looked at; `focus` puts the caret there. */
  readonly goTo: (file: string, at: IPosition, focus: boolean) => void;
  /** Lets go of the documents of files that are not the project's. */
  readonly forgetOthers: () => void;
  readonly dispose: () => void;
}

/** What the editor shows, and where it stands. */
export interface ShownFrom {
  readonly place: HTMLElement;
  readonly project: ProjectDocuments;
  readonly open: OpenFiles;
  /** The text of the document at an address that is not the project's. */
  readonly textAt: (address: string) => string | undefined;
}

/** An editor showing the file `open` shows. */
export function shownFile({ place, project, open, textAt }: ShownFrom): ShownFile {
  const editor = istaEditor(place, (address) => open.look(fileOfDocument(address)));
  /** The document of `file`, one that is not the project's made of its text as it is first shown. */
  const documentOf = (file: string) => {
    const address = projectDocument(file);
    const at = Uri.parse(address);
    const own = project.documentOf(file) ?? monacoEditor.getModel(at);
    const text = own === null ? textAt(address) : undefined;
    return own ?? (text === undefined ? undefined : monacoEditor.createModel(text, languageId, at));
  };
  const follow = () => {
    const { shown } = open.get();
    editor.show(
      shown === undefined ? undefined : documentOf(shown),
      shown !== undefined && project.documentOf(shown) !== undefined,
    );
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
    goTo: (file, at, focus) => {
      open.look(file);
      editor.goTo(at, focus);
    },
    forgetOthers: () => {
      const { scheme } = Uri.parse(projectDocument(project.main));
      for (const model of monacoEditor.getModels()) {
        const file = fileOfDocument(model.uri.toString(true));
        if (model.uri.scheme === scheme && project.documentOf(file) !== model) {
          model.dispose();
        }
      }
    },
    dispose: () => {
      for (const stop of stops) {
        stop();
      }
      editor.dispose();
    },
  };
}
