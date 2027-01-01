/**
 * The lines of the tracks drawn (model/links.ts; the canvas, Timeline: who started a lane): a
 * thin dotted line from a row, at the mark of the step that started a lane, down and round a
 * corner to where the lane begins, and from a lane's end back up to where that row goes on.
 *
 * - **Dotted,** because a thin solid line already says a lane waits.
 * - **Over the rows:** under them a line would be lost behind the tint of a selected one.
 * - **A gap is the crossed row's own** (tracks.tsx, over its bar): the line over it is the same
 *   line, so the gap alone says it belongs to neither.
 */

import type { ReactNode } from 'react';
import type { LinkDrawn } from './link-paths.ts';

/** The lines `drawn`, over the rows: `width` and `height` of the tracks they lie on. */
export function Links({
  drawn,
  width,
  height,
}: {
  readonly drawn: readonly LinkDrawn[];
  readonly width: number;
  readonly height: number;
}): ReactNode {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-6 z-1 translate-x-(--head) fill-none"
      height={height}
      width={width}
    >
      {drawn.map(({ path, kind, inScope }) => (
        <path
          className={inScope ? 'stroke-ice opacity-70' : 'stroke-mute opacity-80'}
          d={path}
          data-link={kind}
          key={path}
          strokeDasharray="1.5 3.5"
          strokeLinecap="round"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}
