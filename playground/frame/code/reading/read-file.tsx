/**
 * The file shown of a project the page only reads (reader.ts): coloured as the person's editor
 * colours it, the run's marks on its lines and the breakpoints in its margin, each file scrolled where it was left.
 */

import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Blocks, Empty } from '../../../kit/blocks/layout.tsx';
import { SourceView } from '../../../kit/source/source-view.tsx';
import { moduleShown } from '../../../kit/words/sites.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import type { CodeLooked } from '../code-looked.ts';
import { marksIn } from '../line-marks.ts';
import type { GoneTo, Reader } from './reader.ts';
import { useMargin } from './use-margin.ts';
import { type ReadSource, useSource } from './use-source.ts';

/** Keeps `box` where `file`, drawn as `text`, was left, or brings the line gone to in it into sight. */
function useScrolled(
  box: RefObject<HTMLDivElement | null>,
  {
    file,
    text,
    gone,
  }: { file: string | undefined; text: string | undefined; gone: GoneTo | undefined },
): () => void {
  const left = useRef(new Map<string, number>());
  const stood = useRef<{ file?: string; gone?: GoneTo }>({});
  useLayoutEffect(() => {
    const before = stood.current;
    if (file === undefined || text === undefined) {
      // Nothing is drawn: the box is at its top by itself, which is no file's scroll.
      stood.current = before.gone === undefined ? {} : { gone: before.gone };
      return;
    }
    stood.current = { file, ...(gone === undefined ? {} : { gone }) };
    if (gone !== undefined && gone.file === file && gone !== before.gone) {
      box.current
        ?.querySelector(`[data-line="${gone.line}"]`)
        ?.scrollIntoView?.({ block: 'center' });
    } else if (file !== before.file && box.current !== null) {
      box.current.scrollTop = left.current.get(file) ?? 0;
    }
  }, [box, file, text, gone]);
  return () => {
    const { file: drawn } = stood.current;
    if (drawn !== undefined && box.current !== null) {
      left.current.set(drawn, box.current.scrollTop);
    }
  };
}

export function ReadFile({
  session,
  code,
  read,
  reader: { open, gone },
}: {
  readonly session: BaseSession;
  readonly code: CodeLooked;
  readonly read: ReadSource;
  readonly reader: Reader;
}): ReactNode {
  const { now } = session;
  const { shown } = useSyncExternalStore(open.subscribe, open.get);
  const wentTo = useSyncExternalStore(gone.subscribe, gone.get);
  const module = moduleShown(shown, now);
  const source = useSource(read, shown, now.build?.latest);
  const margin = useMargin(session, module, source?.text);
  const box = useRef<HTMLDivElement>(null);
  const keepsScroll = useScrolled(box, { file: shown, text: source?.text, gone: wentTo });
  return (
    <div className="h-full overflow-auto bg-code" onScroll={keepsScroll} ref={box}>
      {module === undefined || source === undefined ? (
        <Blocks>
          <Empty title="Reading the file" why="Its text comes with the build." />
        </Blocks>
      ) : (
        <SourceView
          key={shown}
          old={code.old}
          spans={source.spans}
          text={source.text}
          {...marksIn(code.marks, module)}
          {...margin}
        />
      )}
    </div>
  );
}
