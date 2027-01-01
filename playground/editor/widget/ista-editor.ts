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
 * - **The run's marks are decorations** (`mark`): whole lines by their marks' classes
 *   (../../kit/source/line-mark.ts), what a line changed after its end, and the step stood on,
 *   its lines and its words on each (step-parts.ts). Of the document shown alone, and gone with it.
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
  STEP_LINE,
  STRONG_NUMBER,
  stepPartClasses,
  strong,
  VALUE_MARK,
} from '../../kit/source/line-mark.ts';
import { languageId } from '../language/language-id.ts';
import { type BreakpointMargin, breakpointMargin } from './breakpoint-margin.ts';
import { type StepPart, stepParts } from './step-parts.ts';
import { CODE_LABEL, tabPassesUntilEdited } from './tab-key.ts';

/**
 * The type code is set in: the design's mono family by its variable, since Monaco writes the family into its own styles,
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
  /** The words of the step stood on: its lines are drawn as the step's, whatever their own marks. */
  readonly words?: SiteWords | undefined;
  /** The lines are of a build older than the code: the run's marks are drawn muted (`drawnAs`). */
  readonly old: boolean;
}

/**
 * The parts of the step `marks` says is stood on, by their lines in `model`; none of a build
 * older than the code, whose columns may have moved, nor past the text.
 */
function stepIn(
  model: monacoEditor.ITextModel,
  { words, old }: EditorMarks,
): ReadonlyMap<number, StepPart> {
  if (words === undefined || old || words.to.line > model.getLineCount()) {
    return new Map();
  }
  return new Map(
    stepParts(words, (line) => model.getLineMaxColumn(line)).map((part) => [part.line, part]),
  );
}

/** The marks saying the code is wrong on a line: a step's line keeps them, drawn as they are. */
const wrong: ReadonlySet<LineMark | undefined> = new Set(['fail', 'error']);

/**
 * How a line marked `mark` is drawn over its whole width. A line of the step is the step's,
 * with its mark's class beside it only to name it: its code is never dimmed.
 */
function lineOptions(
  mark: LineMark | undefined,
  isOfStep: boolean,
  old: boolean,
): monacoEditor.IModelDecorationOptions | undefined {
  if (isOfStep && !wrong.has(mark)) {
    const named = mark === undefined || mark === 'dim' ? [] : [drawnAs(mark, old)];
    return {
      isWholeLine: true,
      className: [...named, STEP_LINE].join(' '),
      // The line's ground runs under its number too: Monaco draws the margin apart.
      marginClassName: STEP_LINE,
      lineNumberClassName: STRONG_NUMBER,
    };
  }
  return (
    mark && {
      isWholeLine: true,
      className: drawnAs(mark, old),
      // A line's own class is its background's: the text of a dimmed line is dimmed by the
      // same class on the text itself.
      ...(mark === 'dim' ? { inlineClassName: markClasses.dim } : {}),
      ...(strong.has(mark) ? { lineNumberClassName: STRONG_NUMBER } : {}),
    }
  );
}

/**
 * `marks` as decorations of `model`: a line's mark over its whole width, its values after its
 * end, and the step stood on over its own words on each of its lines.
 */
function decorationsOf(
  model: monacoEditor.ITextModel,
  marks: EditorMarks,
): monacoEditor.IModelDeltaDecoration[] {
  const { marked, values, rest, old } = marks;
  const lines = Array.from({ length: model.getLineCount() }, (_, at) => at + 1);
  const step = stepIn(model, marks);
  return lines.flatMap((line) => {
    const end = model.getLineMaxColumn(line);
    const part = step.get(line);
    const ofLine = lineOptions(marked.get(line) ?? rest, part !== undefined, old);
    const written = values.get(line) ?? [];
    return [
      ...(ofLine === undefined ? [] : [{ range: new Range(line, 1, line, end), options: ofLine }]),
      ...(part === undefined
        ? []
        : [
            {
              range: new Range(line, part.from, line, part.to),
              options: { className: stepPartClasses[part.shape] },
            },
          ]),
      ...written.map((value) => ({
        range: new Range(line, end, line, end),
        options: { after: { content: value, inlineClassName: VALUE_MARK }, showIfCollapsed: true },
      })),
    ];
  });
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
