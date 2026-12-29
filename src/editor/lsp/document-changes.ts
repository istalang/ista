/**
 * A document's text after the changes of one `didChange`: each applied to the text the one before
 * it left, as the protocol orders them, a range's new text or the whole text alike.
 *
 * A range is read as every request's is (locations.ts `spanOfRange`): a column past its line's end
 * means that end, a line past the last the end of the text, so a client's range can't leave the
 * text, and no change throws.
 */

import type { TextDocumentContentChangeEvent } from 'vscode-languageserver';
import { applyEdits } from '../../foundation/text/edits.ts';
import { LineMap } from '../../foundation/text/line-map.ts';
import { spanOfRange } from './locations.ts';

/** `text` with `changes` made, in the order they are given. */
export function changedText(
  text: string,
  changes: readonly TextDocumentContentChangeEvent[],
): string {
  return changes.reduce(
    (current, change) =>
      'range' in change
        ? applyEdits(current, [
            { span: spanOfRange(new LineMap(current), change.range), text: change.text },
          ])
        : change.text,
    text,
  );
}
