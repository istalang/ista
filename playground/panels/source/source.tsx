/**
 * Source (playground/README.md, Page rules): the project's files shown read only, where
 * the page holds no editor. What a `file:line` link goes to, with where the program stands, or a
 * replay, marked on its lines.
 */

import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { Blocks, Empty, PanelHead } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { SourceView } from '../../kit/source/source-view.tsx';
import { fileOf, mayHaveMoved } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { useReplay } from '../../view/replay.ts';
import { awaitedWords } from '../shared/awaited.ts';
import { replayMarks, standingMarks } from '../shared/line-marks.ts';
import { useSteps } from '../shared/record-asked.ts';
import { useSource } from '../shared/use-source.ts';
import { moduleShown } from './module-shown.ts';

/** A box whose line `line` is brought into sight once `isDrawn`. */
function useLineInSight(
  line: number | undefined,
  isDrawn: boolean,
): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (line !== undefined && isDrawn) {
      box.current?.querySelector(`[data-line="${line}"]`)?.scrollIntoView?.({ block: 'center' });
    }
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

export function Source({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const build = viewed.build?.taken;
  const files = build?.files ?? [];
  const gone = viewed.source;
  // The file picked by hand holds until a link goes to a line: the latest of the two wins.
  const [picked, setPicked] = usePageState<
    { readonly module: string; readonly after: unknown } | undefined
  >('source:picked', undefined);
  const module =
    picked !== undefined && picked.after === gone ? picked.module : moduleShown(viewed, build);
  const file = module === undefined ? undefined : fileOf(module, build);
  const source = useSource(session, file);
  const replay = useReplay(viewed);
  const steps = useSteps(session, replay);
  const box = useLineInSight(
    gone?.module === module ? gone?.line : undefined,
    source !== undefined,
  );
  const marks =
    module === undefined || source === undefined || replay === undefined || steps === undefined
      ? undefined
      : replayMarks(steps, module, awaitedWords(viewed));
  return (
    <>
      <PanelHead
        about="The project's files, read only. Edit them in your editor."
        moved={mayHaveMoved(viewed)}
        title="Source"
      />
      {files.length > 1 ? (
        <div className="border-line border-b px-3.5 py-2">
          <Files
            chosen={module}
            files={files}
            onChoose={(id) => setPicked({ module: id, after: gone })}
          />
        </div>
      ) : null}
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
            old={mayHaveMoved(viewed)}
            spans={source.spans}
            text={source.text}
            {...(marks ?? standingMarks(viewed, module))}
          />
        )}
      </div>
    </>
  );
}
