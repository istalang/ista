/**
 * A stand-in in the place of a page's editor, for a test of the frame: a plain field saying which
 * file it shows, and over a session the run's marks on that file's lines, drawn as the kit draws
 * a source (`data-line`, `data-mark`), so a test reads where the page looks without an editor.
 */

import type { Store, View } from '@istalang/ista/playground';
import { type ReactNode, useSyncExternalStore } from 'react';
import { marksIn } from '../../editor/marks/editor-marks.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { SourceView } from '../../kit/source/source-view.tsx';
import { moduleShown } from '../../kit/words/sites.ts';
import type { MainOpen } from '../places/main/main-open.ts';
import type { CodeLooked } from './code-looked.ts';

/** The text of any file here: enough lines for the record fixtures' sites. */
const text = Array.from({ length: 24 }, (_, at) => `line ${at + 1}`).join('\n');

/** The code as the page last looked at it, which a shell's editor would draw. */
export type Looked = Store<CodeLooked | undefined>;

/** The marks of the file shown, on its lines. */
function Marked({
  view,
  shown,
  looked,
}: {
  readonly view: View;
  readonly shown: string | undefined;
  readonly looked: Looked;
}): ReactNode {
  const module = moduleShown(shown, usePlayground(view));
  const code = useSyncExternalStore(looked.subscribe, looked.get);
  return module === undefined || code === undefined ? null : (
    <SourceView old={code.old} spans={[]} text={text} {...marksIn(code.marks, module)} />
  );
}

export function EditorShown({
  open,
  over,
}: {
  readonly open: MainOpen;
  /** The session whose marks are drawn; none draws the field alone. */
  readonly over?: { readonly view: View; readonly looked: Looked } | undefined;
}): ReactNode {
  const { shown } = useSyncExternalStore(open.subscribe, open.get);
  return (
    <>
      <textarea aria-label="Editor" data-file={shown} />
      {over === undefined ? null : <Marked shown={shown} {...over} />}
    </>
  );
}
