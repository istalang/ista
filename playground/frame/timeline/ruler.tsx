/**
 * The timeline's ruler of times, with the handle its line is moved by (seek.ts): dragged, brought
 * by a press on the ruler, or moved by the keys of a slider, which it is.
 */

import { streamOf } from '@istalang/ista/playground';
import type { PointerEvent, ReactNode } from 'react';
import { columnWidth, edge } from './columns.ts';
import type { SeekKey, useSeek } from './seek.ts';
import type { Timeline } from './timeline-model.ts';

const slides: ReadonlyMap<string, SeekKey> = new Map([
  ['ArrowLeft', 'before'],
  ['ArrowRight', 'after'],
  ['Home', 'first'],
  ['End', 'newest'],
]);

/** The ruler of times, `children` its labels, with the handle the line is moved by. */
export function Ruler({
  timeline: { labels, now, line, tracks },
  at,
  seek,
  children,
}: {
  readonly timeline: Timeline;
  readonly at: number;
  readonly seek: ReturnType<typeof useSeek>;
  readonly children: ReactNode;
}): ReactNode {
  const spotOf = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
    const x = clientX - currentTarget.getBoundingClientRect().left - edge;
    const column = Math.max(0, Math.floor(x / columnWidth));
    return {
      column,
      along: Math.min(1, Math.max(0, (x - column * columnWidth) / (columnWidth / 2))),
    };
  };
  const hasRun = now > 0;
  const column = Math.min(line.column, now - 1);
  const own = tracks.find(({ node }) => streamOf(node.ran) === line.stream);
  return (
    <div
      className={`relative min-w-0 flex-1 touch-none select-none ${hasRun ? 'cursor-pointer' : ''}`}
      onPointerDown={(event) => {
        if (hasRun && event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.querySelector<HTMLElement>('[role=slider]')?.focus();
          event.preventDefault();
          seek.to(spotOf(event));
        }
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          seek.to(spotOf(event));
        }
      }}
      onPointerUp={seek.over}
    >
      {children}
      {hasRun ? (
        <div
          aria-label="Where you look in the run"
          aria-valuemax={now}
          aria-valuemin={1}
          aria-valuenow={column + 1}
          aria-valuetext={`${own === undefined ? 'The newest' : own.node.words}, ${labels[column]}`}
          className="-ml-[7px] absolute top-0 z-1 h-6 w-3.5 cursor-grab bg-ink [clip-path:polygon(0_0,100%_0,100%_60%,50%_100%,0_60%)] focus-visible:bg-ice"
          onKeyDown={(event) => {
            const key = slides.get(event.key);
            if (key !== undefined) {
              event.preventDefault();
              seek.by(key);
            }
          }}
          role="slider"
          style={{ left: at }}
          tabIndex={0}
        />
      ) : null}
    </div>
  );
}
