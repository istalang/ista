/**
 * Source (playground/README.md, Page rules): the project's files shown read only, where
 * the page holds no editor. What a `file:line` link goes to, and what follows the position looked
 * at, with where the program stands, or stood then, marked on its lines.
 */

import type { BuildShown } from '@istalang/ista/playground';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { Blocks, Empty, PanelHead } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { useChosenUntil } from '../../kit/page-state.ts';
import { SourceView } from '../../kit/source/source-view.tsx';
import { libraryOfFile } from '../../kit/words/library-words.ts';
import { filesNamed } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { useCodeLooked } from '../../view/history/code-looked.ts';
import { marksIn } from '../../view/history/line-marks.ts';
import { useMargin } from '../shared/use-margin.ts';
import { useSource } from '../shared/use-source.ts';
import { moduleShown } from './module-shown.ts';

/**
 * A box whose line `line` is brought into sight once `isDrawn`, and stays there as the box takes
 * another size, unless it was scrolled away from.
 */
function useLineInSight(
  line: number | undefined,
  isDrawn: boolean,
): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const { current: scrolled } = box;
    const drawn = scrolled?.querySelector(`[data-line="${line}"]`);
    if (!(scrolled && drawn && isDrawn)) {
      return;
    }
    const reveal = () => drawn.scrollIntoView?.({ block: 'center' });
    reveal();
    let height = scrolled.clientHeight;
    const observer = new ResizeObserver(() => {
      const top = drawn.getBoundingClientRect().top - scrolled.getBoundingClientRect().top;
      const wasSeen = top >= 0 && top < height;
      height = scrolled.clientHeight;
      if (wasSeen && top + drawn.clientHeight > height) {
        reveal();
      }
    });
    observer.observe(scrolled);
    return () => observer.disconnect();
  }, [line, isDrawn]);
  return box;
}

/** As many files as stand side by side in a panel's width; more are a list to choose from. */
const sideBySide = 4;
const FILE = 'File';

/** The file shown, chosen among `files`: a few side by side, a project's many as a list. */
function Files({
  files,
  chosen,
  onChoose,
}: {
  readonly files: readonly { readonly path: string; readonly module: string }[];
  readonly chosen: string | undefined;
  readonly onChoose: (module: string) => void;
}): ReactNode {
  if (files.length <= sideBySide) {
    return (
      <Segmented
        choices={files.map(({ path, module: id }) => ({ id, title: path }))}
        chosen={chosen}
        label={FILE}
        onChoose={onChoose}
      />
    );
  }
  return (
    <select
      aria-label={FILE}
      className="min-h-[34px] max-w-full rounded-[7px] border border-line2 bg-bg px-2.5 py-1.5 font-mono text-[13px] text-ink small:min-h-11"
      onChange={(event) => onChoose(event.target.value)}
      value={chosen ?? ''}
    >
      {files.map(({ path, module: id }) => (
        <option key={id} value={id}>
          {path}
        </option>
      ))}
    </select>
  );
}

/** The file shown: the one chosen among the build's, and whose it is where a library's. */
function FileShown({
  build,
  module,
  onChoose,
}: {
  readonly build: BuildShown | undefined;
  readonly module: string | undefined;
  readonly onChoose: (module: string) => void;
}): ReactNode {
  const files = build?.files ?? [];
  const library = libraryOfFile(module, build);
  return files.length > 1 ? (
    <div className="flex flex-wrap items-center gap-3 border-line border-b px-3.5 py-2">
      <Files chosen={module} files={files} onChoose={onChoose} />
      {library === undefined ? null : (
        <span className="whitespace-nowrap text-[13px] text-text">{library}</span>
      )}
    </div>
  ) : null;
}

export function Source({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const build = now.build?.taken;
  const code = useCodeLooked(session);
  // A link's line goes as the page moves on, so while there is one it is the later.
  const gone = now.source ?? code.at;
  // The file picked by hand holds until the page goes to another line.
  const [picked, pick] = useChosenUntil<string>(
    'source:picked',
    gone && `${gone.module}:${gone.line}`,
  );
  const module = picked ?? moduleShown(now, gone?.module);
  const file = filesNamed(now).find((each) => each.module === module)?.path;
  const source = useSource(session, file);
  const margin = useMargin(session, module, source?.text);
  const box = useLineInSight(
    gone?.module === module ? gone?.line : undefined,
    source !== undefined,
  );
  return (
    <>
      <PanelHead
        about="The project's files, read only. Edit them in your editor."
        moved={code.old}
        title="Source"
      />
      <FileShown build={build} module={module} onChoose={pick} />
      <div className="min-h-0 flex-1 overflow-auto bg-code" ref={box}>
        {module === undefined || source === undefined ? (
          <Blocks>
            <Empty
              title={build === undefined ? 'Waiting for a build that works' : 'Reading the file'}
              why={
                build === undefined
                  ? 'This panel fills in when the build is ready.'
                  : 'Its text comes with the build.'
              }
            />
          </Blocks>
        ) : (
          <SourceView
            old={code.old}
            spans={source.spans}
            text={source.text}
            {...marksIn(code.marks, module)}
            {...margin}
          />
        )}
      </div>
    </>
  );
}
