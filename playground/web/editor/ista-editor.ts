/**
 * The page's editor (docs/arch/playground.md): plain Monaco on the program's one
 * document, its features the language server's (language-client.ts), its colours the server's
 * semantic tokens in the design's colours, which whoever places it shows (editor-theme.ts).
 *
 * - **The editor owns the text.** What a session builds is what the server wrote of this model's
 *   edits; `version` is the number the client sends with each, which a build is asked of.
 * - **Monaco's own worker is an entry of this bundle** (editor.worker.ts), named here so a bundler
 *   finds it.
 * - **Its type is the page's** (`codeType`), measured again once the page's faces are fetched
 *   (../../frame/fonts.ts), or the caret would stand by the fallback's widths.
 * - **Only the program is edited.** Another document opens in this editor read only, whoever
 *   opens it: a definition gone to (a std module's), or a line of another file of the project
 *   (`goTo`). One of the project's is the language server's document too, by its file's address,
 *   so it is coloured and hovered as the program is; it is let go of as the program is replaced,
 *   since another example's files lie where it did.
 * - **The run's marks are decorations** (`mark`): whole lines by the classes the source read
 *   only is drawn by (../../kit/source/source-view.tsx), and what a line changed after its end.
 *   Of the document shown alone, and gone with it.
 * - **Its margin takes breakpoints** (breakpoint-margin.ts).
 */

import { type IPosition, languages, editor as monacoEditor, Range, Uri } from 'monaco-editor';
import { keptInSight } from '../../kit/source/kept-in-sight.ts';
import {
  drawnAs,
  type LineMark,
  markClasses,
  STRONG_NUMBER,
  strong,
  VALUE_MARK,
} from '../../kit/source/line-mark.ts';
import { type BreakpointMargin, breakpointMargin } from './breakpoint-margin.ts';
import { languageClient } from './language-client.ts';
import { languageId } from './language-id.ts';
import { CODE_LABEL, tabPassesUntilEdited } from './tab-key.ts';

/**
 * The type code is set in, as the page's read-only source is (../../kit/source/source-view.tsx):
 * the design's mono family by its variable, since Monaco writes the family into its own styles,
 * and a line height below 8 is Monaco's multiple of the size.
 */
const codeType = { fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.75 } as const;

const options = {
  'semanticHighlighting.enabled': true,
  ariaLabel: CODE_LABEL,
  automaticLayout: true,
  glyphMargin: true,
  ...codeType,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  tabSize: 2,
} as const;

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
  /** The path of the document shown read only in place of the program; undefined for the program. */
  readonly reading: () => string | undefined;
  /** Calls `changed` once another document is shown; what stops it. */
  readonly onReading: (changed: () => void) => () => void;
  /** Shows the program, where another document was shown. */
  readonly showProgram: () => void;
  /**
   * Goes to `at`, lines and columns from one: in the program, or in `other`, a file of the
   * project given by its address and its text. `focus` puts the caret there, ready for the
   * keyboard; without it the line is only brought into sight.
   */
  readonly goTo: (at: IPosition, other: OtherDocument | undefined, focus: boolean) => void;
  /** Whether the keyboard is in the code. */
  readonly isTypedIn: () => boolean;
  /** The text of the document shown, and what calls `changed` after each change to it. */
  readonly shown: {
    readonly text: () => string;
    readonly onChange: (changed: () => void) => () => void;
  };
  /** The breakpoints beside the lines of the document shown. */
  readonly margin: Pick<BreakpointMargin, 'draw' | 'onPress'>;
  /** Marks the lines of the document shown; none clears them. */
  readonly mark: (marks: EditorMarks | undefined) => void;
  readonly dispose: () => void;
}

/** The marks of one document's lines, as the run gives them. */
export interface EditorMarks {
  readonly marked: ReadonlyMap<number, LineMark>;
  /** What a line changed, written after it. */
  readonly values: ReadonlyMap<number, readonly string[]>;
  /** The mark of every line `marked` leaves out. */
  readonly rest?: LineMark | undefined;
  /** The lines are of a build older than the code: the run's marks are drawn muted (`drawnAs`). */
  readonly old: boolean;
}

/** `marks` as decorations of `model`: a line's mark over its whole width, its values after its end. */
function decorationsOf(
  model: monacoEditor.ITextModel,
  { marked, values, rest, old }: EditorMarks,
): monacoEditor.IModelDeltaDecoration[] {
  const lines = Array.from({ length: model.getLineCount() }, (_, at) => at + 1);
  return lines.flatMap((line) => {
    const mark = marked.get(line) ?? rest;
    const end = model.getLineMaxColumn(line);
    const written = values.get(line) ?? [];
    return [
      ...(mark === undefined
        ? []
        : [
            {
              // A line's own class is its background's: the text of a dimmed line is dimmed by
              // the same class on the text itself.
              range: new Range(line, 1, line, end),
              options: {
                isWholeLine: true,
                className: drawnAs(mark, old),
                ...(mark === 'dim' ? { inlineClassName: markClasses.dim } : {}),
                ...(strong.has(mark) ? { lineNumberClassName: STRONG_NUMBER } : {}),
              },
            },
          ]),
      ...written.map((value) => ({
        range: new Range(line, end, line, end),
        options: { after: { content: value, inlineClassName: VALUE_MARK }, showIfCollapsed: true },
      })),
    ];
  });
}

/** A document shown beside the program: its address, and its text as it stands. */
interface OtherDocument {
  readonly document: string;
  readonly text: string;
}

/** The model of `other`, holding its text as it stands now. */
function modelOf({ document: address, text: its }: OtherDocument): monacoEditor.ITextModel {
  const held = monacoEditor.getModel(Uri.parse(address));
  if (held !== null && held.getValue() !== its) {
    held.setValue(its);
  }
  return held ?? monacoEditor.createModel(its, languageId, Uri.parse(address));
}

/** Shows `model` in `editor`, at `at` where one is given. */
function show(editor: monacoEditor.ICodeEditor, model: monacoEditor.ITextModel, at?: IPosition) {
  if (editor.getModel() !== model) {
    editor.setModel(model);
  }
  if (at !== undefined) {
    editor.setPosition(at);
    editor.revealPositionInCenter(at);
  }
}

/** Goes to `at` of `model`: the caret there where `focus` asks, else the line brought into sight. */
function goneTo(
  editor: monacoEditor.ICodeEditor,
  model: monacoEditor.ITextModel,
  at: IPosition,
  focus: boolean,
) {
  if (focus) {
    show(editor, model, at);
    // As a definition gone to leaves it: the caret at the line, ready for the keyboard.
    editor.focus();
    return;
  }
  show(editor, model);
  editor.revealLineInCenterIfOutsideViewport(at.lineNumber);
}

/** Keeps the line last given in sight as `editor` takes another size (kit/source/kept-in-sight.ts). */
function keepingInSight(editor: monacoEditor.ICodeEditor): (line: number) => void {
  let kept: number | undefined;
  const sized = keptInSight({
    height: () => editor.getLayoutInfo().height,
    line: () =>
      kept === undefined
        ? undefined
        : {
            top: editor.getTopForLineNumber(kept) - editor.getScrollTop(),
            bottom: editor.getBottomForLineNumber(kept) - editor.getScrollTop(),
          },
    reveal: () => {
      if (kept !== undefined) {
        editor.revealLineInCenter(kept);
      }
    },
  });
  editor.onDidLayoutChange(sized);
  editor.onDidChangeModel(() => {
    kept = undefined;
  });
  return (line) => {
    kept = line;
  };
}

/** Goes to a line of the program `model` or of another document, and keeps it in sight. */
function goingIn(
  editor: monacoEditor.ICodeEditor,
  model: monacoEditor.ITextModel,
): IstaEditor['goTo'] {
  const keepInSight = keepingInSight(editor);
  return (at, other, focus) => {
    goneTo(editor, other === undefined ? model : modelOf(other), at, focus);
    keepInSight(at.lineNumber);
  };
}

/** The text of the document `editor` shows, whichever it is. */
const shownIn = (editor: monacoEditor.ICodeEditor): IstaEditor['shown'] => ({
  text: () => editor.getModel()?.getValue() ?? '',
  onChange: (changed) => {
    const listening = editor.onDidChangeModelContent(changed);
    return () => listening.dispose();
  },
});

let isSetUp = false;

/** What Monaco is told once per page: its worker and the language. */
function setUp(): void {
  if (isSetUp) {
    return;
  }
  isSetUp = true;
  globalThis.MonacoEnvironment = {
    getWorker: () => new Worker(new URL('./editor.worker.ts', import.meta.url), { type: 'module' }),
  };
  languages.register({ id: languageId, extensions: ['.ista'] });
  monacoEditor.registerEditorOpener({
    openCodeEditor: (source, resource, at) => {
      const model = monacoEditor.getModel(resource);
      if (model === null) {
        return false;
      }
      const start = at && 'startLineNumber' in at;
      show(source, model, start ? { lineNumber: at.startLineNumber, column: at.startColumn } : at);
      return true;
    },
  });
}

/**
 * Has Monaco measure its letters again whenever a face is fetched, which is when it is first
 * drawn in, after Monaco measured the fallback's; what stops it.
 */
function measuredAsFontsLoad(): () => void {
  const measured = () => monacoEditor.remeasureFonts();
  const { fonts } = globalThis.document;
  fonts.addEventListener('loadingdone', measured);
  return () => fonts.removeEventListener('loadingdone', measured);
}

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
    ...options,
  });
  const stopMeasuring = measuredAsFontsLoad();
  const tabKey = tabPassesUntilEdited(editor);
  const marks = editor.createDecorationsCollection();
  const margin = breakpointMargin(editor);
  // After the model: the client syncs the models there are as it starts.
  languageClient(language);
  const readOnlyElsewhere = editor.onDidChangeModel(() =>
    editor.updateOptions({ readOnly: editor.getModel() !== model }),
  );
  return {
    text: () => model.getValue(),
    version: () => model.getVersionId(),
    replace: (next) => {
      editor.setModel(model);
      for (const other of monacoEditor.getModels()) {
        if (other !== model && other.uri.scheme === model.uri.scheme) {
          other.dispose();
        }
      }
      model.setValue(next);
    },
    onChange: (changed) => {
      const listening = model.onDidChangeContent(changed);
      return () => listening.dispose();
    },
    reading: () => {
      const shown = editor.getModel();
      return shown === null || shown === model ? undefined : shown.uri.path;
    },
    onReading: (changed) => {
      const listening = editor.onDidChangeModel(changed);
      return () => listening.dispose();
    },
    shown: shownIn(editor),
    margin,
    isTypedIn: () => editor.hasTextFocus(),
    showProgram: () => editor.setModel(model),
    goTo: goingIn(editor, model),
    mark: (given) => {
      const shown = editor.getModel();
      marks.set(given === undefined || shown === null ? [] : decorationsOf(shown, given));
    },
    dispose: () => {
      stopMeasuring();
      tabKey.dispose();
      margin.dispose();
      readOnlyElsewhere.dispose();
      editor.dispose();
      model.dispose();
    },
  };
}
