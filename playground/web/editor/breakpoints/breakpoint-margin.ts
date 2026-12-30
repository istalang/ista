/**
 * The breakpoints in the margin of the page's editor (../ista-editor.ts), beside the lines of
 * whatever document it shows: a dot on each line that has one, and one offered on the line pointed
 * at. A press beside a line's number, or on it, asks for one; so does the caret's line by a command
 * of the editor's own (F1, "Toggle breakpoint"), for a keyboard.
 */

import { editor as monacoEditor, Range } from 'monaco-editor';
import { type BreakpointDot, DOT_OFFERED, dotClasses } from '../../../kit/source/breakpoint-dot.ts';

/** Where in the editor a press is on a line's margin: beside its number, or on it. */
const margins: ReadonlySet<monacoEditor.MouseTargetType> = new Set([
  monacoEditor.MouseTargetType.GUTTER_GLYPH_MARGIN,
  monacoEditor.MouseTargetType.GUTTER_LINE_NUMBERS,
]);

/** The line whose margin the pointer is on; none elsewhere. */
const marginLine = ({ target }: monacoEditor.IEditorMouseEvent): number | undefined =>
  margins.has(target.type) ? target.position?.lineNumber : undefined;

const dotAt = (line: number, glyphMarginClassName: string) => ({
  range: new Range(line, 1, line, 1),
  options: { glyphMarginClassName },
});

export interface BreakpointMargin {
  /** Draws the breakpoints of the document shown, by line. */
  readonly draw: (dots: ReadonlyMap<number, BreakpointDot>) => void;
  /** Calls `pressed` with the line one is asked for on, or taken from; what stops it. */
  readonly onPress: (pressed: (line: number) => void) => () => void;
  readonly dispose: () => void;
}

/** The breakpoints in `editor`'s margin, one offered on the line pointed at. */
export function breakpointMargin(editor: monacoEditor.IStandaloneCodeEditor): BreakpointMargin {
  const drawn = editor.createDecorationsCollection();
  const offered = editor.createDecorationsCollection();
  let dots: ReadonlyMap<number, BreakpointDot> = new Map();
  const offer = (line: number | undefined) =>
    offered.set(line === undefined || dots.has(line) ? [] : [dotAt(line, DOT_OFFERED)]);
  const pointing = [
    editor.onMouseMove((event) => offer(marginLine(event))),
    editor.onMouseLeave(() => offer(undefined)),
  ];
  return {
    draw: (given) => {
      dots = given;
      offered.clear();
      const last = editor.getModel()?.getLineCount() ?? 0;
      drawn.set(
        [...dots]
          .filter(([line]) => line <= last)
          .map(([line, dot]) => dotAt(line, dotClasses[dot])),
      );
    },
    onPress: (pressed) => {
      const listening = [
        editor.onMouseDown((event) => {
          const line = event.event.leftButton ? marginLine(event) : undefined;
          if (line !== undefined) {
            pressed(line);
          }
        }),
        editor.addAction({
          id: 'ista.toggle-breakpoint',
          label: 'Toggle breakpoint',
          run: () => {
            const line = editor.getPosition()?.lineNumber;
            if (line !== undefined) {
              pressed(line);
            }
          },
        }),
      ];
      return () => {
        for (const each of listening) {
          each.dispose();
        }
      };
    },
    dispose: () => {
      for (const each of pointing) {
        each.dispose();
      }
    },
  };
}
