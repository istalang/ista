/**
 * The timeline's ruler of times, with the handle its line is moved by (../seek.ts): dragged,
 * brought by a press on the ruler, or moved by the keys of a slider, which it is.
 */

import type { ReactNode } from 'react';
import type { Timeline } from '../model/timeline-model.ts';
import type { Seek, SeekKey } from '../seek.ts';
import type { useDragging } from './dragging.ts';

const slides: ReadonlyMap<string, SeekKey> = new Map([
  ['ArrowLeft', 'before'],
  ['ArrowDown', 'before'],
  ['ArrowRight', 'after'],
  ['ArrowUp', 'after'],
  ['PageDown', 'farBefore'],
  ['PageUp', 'farAfter'],
  ['Home', 'first'],
  ['End', 'newest'],
]);

/** The ruler of times, `children` its labels, with the handle the line is moved by. */
export function Ruler({
  timeline: { labels, now, line, layout },
  said,
  dragging: { onPointerCancel, onPointerDown, onPointerMove, onPointerUp },
  seek,
  children,
}: {
  readonly timeline: Timeline;
  /** The line the page stands on, in words. */
  readonly said: string;
  readonly dragging: ReturnType<typeof useDragging>;
  readonly seek: Seek;
  readonly children: ReactNode;
}): ReactNode {
  const hasRun = now > 0;
  return (
    <div
      className={`relative min-w-0 flex-1 touch-none select-none ${hasRun ? 'cursor-pointer' : ''}`}
      onPointerCancel={onPointerCancel}
      onPointerDown={(event) => {
        if (hasRun) {
          event.currentTarget.querySelector<HTMLElement>('[role=slider]')?.focus();
          onPointerDown(event);
        }
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {children}
      {hasRun ? (
        <div
          aria-label="Where you look in the run"
          aria-valuemax={layout.places.length}
          aria-valuemin={1}
          aria-valuenow={layout.places.filter(({ left }) => left <= line.left).length}
          aria-valuetext={`${said}, ${labels[Math.min(line.column, now - 1)]}`}
          className="-ml-[7px] absolute top-0 z-1 h-6 w-3.5 cursor-grab bg-ink [clip-path:polygon(0_0,100%_0,100%_60%,50%_100%,0_60%)] focus-visible:bg-ice"
          onKeyDown={(event) => {
            const key = slides.get(event.key);
            if (key !== undefined) {
              event.preventDefault();
              seek.by(key);
            }
          }}
          role="slider"
          style={{ left: line.left }}
          tabIndex={0}
        />
      ) : null}
    </div>
  );
}
