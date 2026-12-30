/**
 * The file shown of a project the page only reads (reader.ts): coloured as the person's editor
 * colours it, the run's marks on its lines, each file scrolled where it was left.
 */

import type { View } from '@istalang/ista/playground';
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Blocks, Empty } from '../../../kit/blocks/layout.tsx';
import { usePlayground } from '../../../kit/session/use-playground.ts';
import { SourceView } from '../../../kit/source/source-view.tsx';
import { filesNamed } from '../../../kit/words/sites.ts';
import { useCodeLooked } from '../code-looked.ts';
import { marksIn } from '../line-marks.ts';
import type { GoneTo, Reader } from './reader.ts';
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
    if (file === undefined || text === undefined) {
      return;
    }
    const before = stood.current;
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
  view,
  read,
  reader: { open, gone },
}: {
  readonly view: View;
  readonly read: ReadSource;
  readonly reader: Reader;
}): ReactNode {
  const now = usePlayground(view);
  const { shown } = useSyncExternalStore(open.subscribe, open.get);
  const wentTo = useSyncExternalStore(gone.subscribe, gone.get);
  const code = useCodeLooked({ now, command: view.send });
  const module = filesNamed(now).find(({ path }) => path === shown)?.module;
  const source = useSource(read, shown, now.build?.latest);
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
        />
      )}
    </div>
  );
}
