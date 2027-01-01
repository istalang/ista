/**
 * The page's editor (docs/arch/playground.md): plain Monaco over the documents of a project
 * (../project-documents.ts), its features the language server's
 * (../language/language-client.ts), its colours the server's semantic tokens in the design's colours,
 * which whoever places it shows (editor-theme.ts).
 *
 * - **It shows one document at a time,** each where the person left it: its caret, its scroll and,
 *   the document's own, its undo. Which one is another's to say (../shown-file.ts).
 * - **Only the project's own are edited,** which whoever shows one says; any other, a library's or a
 *   std module's, is read only.
 * - **Monaco's own worker is an entry of this bundle** (editor.worker.ts), named here so a
 *   bundler finds it.
 * - **Its type is the page's** (`codeType`), measured again once the page's faces are fetched
 *   (../../frame/browser/fonts.ts), or the caret would stand by the fallback's widths.
 * - **The run's marks are decorations** (`mark`): whole lines by the classes the source read
 *   only is drawn by (../../kit/source/source-view.tsx), and what a line changed after its end.
 *   Of the document shown alone, and gone with it.
 * - **Its margin takes breakpoints** (breakpoint-margin.ts).
 * - **What a line's comment is, which brackets pair and where a line indents** are the
 *   toolchain's (`@istalang/ista/language-configuration`), the one file VS Code reads in the
 *   extension: Monaco takes the same, a pattern as a `RegExp` and a pair as an object, and
 *   indents by its rules only at `autoIndent: 'full'`.
 */

import { languageConfiguration } from '@istalang/ista/language-configuration';
import type { SiteWords } from '@istalang/ista/playground';
import { type IPosition, languages, editor as monacoEditor, Range } from 'monaco-editor';
import { keptInSight } from '../../kit/source/kept-in-sight.ts';
import {
  drawnAs,
  type LineMark,
  markClasses,
  STRONG_NUMBER,
  strong,
  VALUE_MARK,
  type WordsMark,
  wordsClasses,
} from '../../kit/source/line-mark.ts';
import { languageId } from '../language/language-id.ts';
import { type BreakpointMargin, breakpointMargin } from './breakpoint-margin.ts';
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
  autoIndent: 'full',
  tabSize: 2,
} as const;

/** The page's editor, as its shell holds it. */
export interface IstaEditor {
  /** Shows `document` where it was left, edited or read only; none shows an empty editor. */
  readonly show: (document: monacoEditor.ITextModel | undefined, isEdited: boolean) => void;
  /**
   * Goes to `at` of the document shown, lines and columns from one. `focus` puts the caret there,
   * ready for the keyboard; without it the line is only brought into sight.
   */
  readonly goTo: (at: IPosition, focus: boolean) => void;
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
  /** Calls `changed` once another document is shown; what stops it. */
  readonly onShown: (changed: () => void) => () => void;
  readonly dispose: () => void;
}

/** The marks of one document's lines, as the run gives them. */
interface EditorMarks {
  readonly marked: ReadonlyMap<number, LineMark>;
  /** What a line changed, written after it. */
  readonly values: ReadonlyMap<number, readonly string[]>;
  /** The mark of every line `marked` leaves out. */
  readonly rest?: LineMark | undefined;
  /** The words stood on, marked over their lines' own marks. */
  readonly words?: { readonly words: SiteWords; readonly mark: WordsMark } | undefined;
  /** The lines are of a build older than the code: the run's marks are drawn muted (`drawnAs`). */
  readonly old: boolean;
}

/**
 * The words `marks` says are stood on, as a decoration of `model`; none of a build older than the
 * code, whose columns may have moved, nor past the text.
 */
function wordsDecoration(
  model: monacoEditor.ITextModel,
  { words, old }: EditorMarks,
): monacoEditor.IModelDeltaDecoration[] {
  if (words === undefined || old || words.words.to.line > model.getLineCount()) {
    return [];
  }
  const { from, to } = words.words;
  return [
    {
      range: new Range(from.line, from.column, to.line, to.column),
      options: { className: wordsClasses[words.mark] },
    },
  ];
}

/**
 * `marks` as decorations of `model`: a line's mark over its whole width, its values after its
 * end, and the words stood on over their own stretch.
 */
function decorationsOf(
  model: monacoEditor.ITextModel,
  marks: EditorMarks,
): monacoEditor.IModelDeltaDecoration[] {
  const { marked, values, rest, old } = marks;
  const lines = Array.from({ length: model.getLineCount() }, (_, at) => at + 1);
  const ofLines = lines.flatMap((line) => {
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
  return [...ofLines, ...wordsDecoration(model, marks)];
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

/** The text of the document `editor` shows, whichever it is. */
const shownIn = (editor: monacoEditor.ICodeEditor): IstaEditor['shown'] => ({
  text: () => editor.getModel()?.getValue() ?? '',
  onChange: (changed) => {
    const listening = editor.onDidChangeModelContent(changed);
    return () => listening.dispose();
  },
});

/** Tells Monaco where its own worker is. */
function namesWorker(): void {
  globalThis.MonacoEnvironment = {
    getWorker: () => new Worker(new URL('./editor.worker.ts', import.meta.url), { type: 'module' }),
  };
}

/**
 * Has `editor` open what it is led to in another document, a definition gone to, by `opened`,
 * which is told its address; what ends it.
 */
function opensElsewhere(editor: monacoEditor.ICodeEditor, opened: (address: string) => void) {
  return monacoEditor.registerEditorOpener({
    openCodeEditor: (source, resource, at) => {
      if (source !== editor || monacoEditor.getModel(resource) === null) {
        return false;
      }
      opened(resource.toString(true));
      if (at !== undefined) {
        const start =
          'startLineNumber' in at ? { lineNumber: at.startLineNumber, column: at.startColumn } : at;
        editor.setPosition(start);
        editor.revealPositionInCenter(start);
      }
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

const pattern = (written: string) => new RegExp(written, 'u');

/** The language's configuration as Monaco takes one (banner). */
function configured(): languages.LanguageConfiguration {
  const { comments, brackets, autoClosingPairs, surroundingPairs, wordPattern, folding } =
    languageConfiguration;
  const { increaseIndentPattern, decreaseIndentPattern } = languageConfiguration.indentationRules;
  return {
    comments,
    brackets: brackets.map(([open = '', close = '']) => [open, close]),
    autoClosingPairs,
    surroundingPairs: surroundingPairs.map(([open = '', close = '']) => ({ open, close })),
    wordPattern: pattern(wordPattern),
    folding,
    indentationRules: {
      increaseIndentPattern: pattern(increaseIndentPattern),
      decreaseIndentPattern: pattern(decreaseIndentPattern),
    },
  };
}

/** An editor in `place`, showing nothing yet; `opened` shows the document at an address it is led to. */
export function istaEditor(place: HTMLElement, opened: (address: string) => void): IstaEditor {
  namesWorker();
  const editor = monacoEditor.create(place, {
    model: null,
    ...options,
  });
  const configuration = languages.setLanguageConfiguration(languageId, configured());
  const stopMeasuring = measuredAsFontsLoad();
  const tabKey = tabPassesUntilEdited(editor);
  const opener = opensElsewhere(editor, opened);
  const marks = editor.createDecorationsCollection();
  const margin = breakpointMargin(editor);
  const keepInSight = keepingInSight(editor);
  /** Where each document was left. */
  const left = new WeakMap<monacoEditor.ITextModel, monacoEditor.ICodeEditorViewState>();
  return {
    show: (document, isEdited) => {
      const before = editor.getModel();
      if (before === (document ?? null)) {
        return;
      }
      const stood = editor.saveViewState();
      if (before !== null && stood !== null) {
        left.set(before, stood);
      }
      editor.updateOptions({ readOnly: !isEdited });
      editor.setModel(document ?? null);
      editor.restoreViewState((document && left.get(document)) ?? null);
    },
    goTo: (at, focus) => {
      if (focus) {
        // As a definition gone to leaves it: the caret at the line, ready for the keyboard.
        editor.setPosition(at);
        editor.revealPositionInCenter(at);
        editor.focus();
      } else {
        editor.revealLineInCenterIfOutsideViewport(at.lineNumber);
      }
      keepInSight(at.lineNumber);
    },
    shown: shownIn(editor),
    margin,
    isTypedIn: () => editor.hasTextFocus(),
    mark: (given) => {
      const shown = editor.getModel();
      marks.set(given === undefined || shown === null ? [] : decorationsOf(shown, given));
    },
    onShown: (changed) => {
      const listening = editor.onDidChangeModel(changed);
      return () => listening.dispose();
    },
    dispose: () => {
      stopMeasuring();
      configuration.dispose();
      tabKey.dispose();
      opener.dispose();
      margin.dispose();
      editor.dispose();
    },
  };
}
