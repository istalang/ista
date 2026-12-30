/**
 * Source (playground/README.md, Page rules): the project's files shown read only, where
 * the page holds no editor. What a `file:line` link goes to, with where the program stands, or a
 * replay, marked on its lines.
 */

import type { Viewed } from '@istalang/ista/playground';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';
import { Blocks, Empty, PanelHead } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { SourceView } from '../../kit/source/source-view.tsx';
import { fileOf } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { useCodeLooked } from '../shared/code-looked.ts';
import { marksIn } from '../shared/line-marks.ts';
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

/**
 * The module shown, and what picks another by hand: the one the page went to, a link's line or
 * the position's, until a file is picked, which holds until the page goes to another line.
 */
function useModuleShown(
  viewed: Viewed,
  gone: { readonly module: string; readonly line: number } | undefined,
): readonly [string | undefined, (module: string) => void] {
  const build = viewed.build?.taken;
  const goneTo = gone && `${gone.module}:${gone.line}`;
  const [picked, setPicked] = usePageState<
    { readonly module: string; readonly after: string | undefined } | undefined
  >('source:picked', undefined);
  const followed =
    gone !== undefined && fileOf(gone.module, build) !== undefined
      ? gone.module
      : moduleShown(viewed, build);
  return [
    picked !== undefined && picked.after === goneTo ? picked.module : followed,
    (module) => setPicked({ module, after: goneTo }),
  ];
}

export function Source({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const build = viewed.build?.taken;
  const files = build?.files ?? [];
  const code = useCodeLooked(session);
  // The line the position stands on is followed before a line a link went to.
  const gone = code.at ?? viewed.source;
  const [module, pick] = useModuleShown(viewed, gone);
  const file = module === undefined ? undefined : fileOf(module, build);
  const source = useSource(session, file);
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
      {files.length > 1 ? (
        <div className="border-line border-b px-3.5 py-2">
          <Segmented
            choices={files.map(({ path, module: id }) => ({ id, title: path }))}
            chosen={module}
            label="File"
            onChoose={pick}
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
            old={code.old}
            spans={source.spans}
            text={source.text}
            {...marksIn(code.marks, module)}
          />
        )}
      </div>
    </>
  );
}
