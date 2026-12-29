/**
 * The page's editor (docs/work/playground/design.md §3): plain Monaco on the program's one
 * document, its features the language server's (language-client.ts), its colours the server's
 * semantic tokens (editor-theme.ts).
 *
 * - **The editor owns the text.** What a session builds is what the server wrote of this model's
 *   edits; `version` is the number the client sends with each, which a build is asked of.
 * - **Monaco's own worker is an entry of this bundle** (editor.worker.ts), named here so a bundler
 *   finds it.
 * - A definition in another document (a std module's) opens it in this editor, read only, and
 *   going back to the program makes it editable again.
 */

import { languages, editor as monacoEditor, Uri } from 'monaco-editor';
import { editorThemes } from './editor-theme.ts';
import { languageClient } from './language-client.ts';
import { languageId } from './language-id.ts';

/** The page's editor, as its shell holds it. */
export interface IstaEditor {
  /** The program's text as it stands. */
  readonly text: () => string;
  /** The version of the program's document, as the language server is told it. */
  readonly version: () => number;
  /** Replaces the program's whole text. */
  readonly replace: (text: string) => void;
  /** Calls `changed` after each change to the program's text; what stops it. */
  readonly onChange: (changed: () => void) => () => void;
  readonly dispose: () => void;
}

let isSetUp = false;

/** What Monaco is told once per page: its worker, the language, the themes. */
function setUp(): void {
  if (isSetUp) {
    return;
  }
  isSetUp = true;
  globalThis.MonacoEnvironment = {
    getWorker: () => new Worker(new URL('./editor.worker.ts', import.meta.url), { type: 'module' }),
  };
  languages.register({ id: languageId, extensions: ['.ista'] });
  for (const [name, theme] of Object.entries(editorThemes)) {
    monacoEditor.defineTheme(name, theme);
  }
  monacoEditor.registerEditorOpener({
    openCodeEditor: (source, resource, at) => {
      const model = monacoEditor.getModel(resource);
      if (model === null) {
        return false;
      }
      source.setModel(model);
      source.updateOptions({ readOnly: resource.scheme !== 'file' });
      if (at !== undefined) {
        const position =
          'lineNumber' in at ? at : { lineNumber: at.startLineNumber, column: at.startColumn };
        source.setPosition(position);
        source.revealPositionInCenter(position);
      }
      return true;
    },
  });
}

const prefersDark = () => globalThis.matchMedia('(prefers-color-scheme: dark)').matches;

/**
 * An editor in `place` on the document at `document` holding `text`, served by the language
 * server behind `language`.
 */
export function istaEditor(
  place: HTMLElement,
  {
    document,
    text,
    language,
  }: { readonly document: string; readonly text: string; readonly language: MessagePort },
): IstaEditor {
  setUp();
  const model = monacoEditor.createModel(text, languageId, Uri.parse(document));
  const editor = monacoEditor.create(place, {
    model,
    theme: prefersDark() ? 'ista-dark' : 'ista-light',
    'semanticHighlighting.enabled': true,
    automaticLayout: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    tabSize: 2,
  });
  // After the model: the client syncs the models there are as it starts.
  languageClient(language);
  return {
    text: () => model.getValue(),
    version: () => model.getVersionId(),
    replace: (next) => {
      editor.setModel(model);
      editor.updateOptions({ readOnly: false });
      model.setValue(next);
    },
    onChange: (changed) => {
      const listening = model.onDidChangeContent(changed);
      return () => listening.dispose();
    },
    dispose: () => {
      editor.dispose();
      model.dispose();
    },
  };
}
