/**
 * The edge of a part of the page, by which it is resized (sizes.ts): dragged, moved by the arrow
 * keys, and pressed twice for the size the page gives it. A separator, as a window splitter is.
 *
 * The size is read off the page as a drag begins, so a part never set, whose size is the page's
 * own, is dragged from where it stands.
 */

import { type PointerEvent, type ReactNode, useRef, useState } from 'react';
import { limits, type Part, useDivision } from './sizes.ts';

/** How far an arrow key moves an edge, in pixels. */
const keyStep = 16;

interface EdgeShape {
  /** What it resizes, as the page says it. */
  readonly title: string;
  /** Whether it is dragged up and down. */
  readonly isAcross: boolean;
  /** Which way the part grows: with the pointer's coordinate, or against it. */
  readonly grows: 1 | -1;
  /** The part of the page the size is of, by its attribute `data-part`. */
  readonly place: string;
}

const edges: Readonly<Record<Part, EdgeShape>> = {
  explorer: {
    title: 'Width of the files',
    isAcross: false,
    grows: 1,
    place: '-right-[3px] inset-y-0 w-[7px] cursor-col-resize small:hidden',
  },
  panels: {
    title: 'Width of the panels',
    isAcross: false,
    grows: -1,
    place: '-left-[4px] inset-y-0 w-[7px] cursor-col-resize small:hidden',
  },
  timeline: {
    title: 'Height of the timeline',
    isAcross: true,
    grows: -1,
    place: 'inset-x-0 -top-[4px] h-[7px] cursor-row-resize small:hidden',
  },
};

/** What the arrow keys do to an edge dragged across, or along: further along the page, or back. */
const keysOf = (isAcross: boolean): ReadonlyMap<string, number> =>
  new Map(
    isAcross
      ? [
          ['ArrowUp', -1],
          ['ArrowDown', 1],
        ]
      : [
          ['ArrowLeft', -1],
          ['ArrowRight', 1],
        ],
  );

/** The size of `part`, whose edge `edge` is, as it is drawn. */
function sizeOf(part: Part, edge: HTMLElement): number {
  // The section the edge is of, or what in it has the size: the timeline's tracks, not its bar.
  const sized = `[data-part=${part}]`;
  const box = (
    edge.closest(sized) ?? edge.parentElement?.querySelector(sized)
  )?.getBoundingClientRect();
  return Math.round((edges[part].isAcross ? box?.height : box?.width) ?? limits[part].least);
}

/** The edge of `part`, placed in the element whose size it sets (`data-part`), or beside it. */
export function Edge({ part }: { readonly part: Part }): ReactNode {
  const [division, setDivision] = useDivision();
  const { title, isAcross, grows, place } = edges[part];
  const { least, most } = limits[part];
  /** The size it had as the keyboard came to it: a part never set has no other to say. */
  const [measured, setMeasured] = useState<number>(least);
  /** Where the last drag began, the size there, and whether it moved: a press alone sets no size. */
  const from = useRef<
    { readonly at: number; readonly size: number; hasMoved: boolean } | undefined
  >(undefined);
  const resize = (edge: HTMLElement, size: number) => {
    const page = edge.closest('[data-ista-frame]')?.getBoundingClientRect();
    const room = ((isAcross ? page?.height : page?.width) ?? 0) * most;
    // A page not measured gives no room to hold it to.
    const held = room > 0 ? Math.min(size, room) : size;
    setDivision(part, Math.round(Math.max(least, held)));
  };
  const at = ({ clientX, clientY }: PointerEvent) => (isAcross ? clientY : clientX);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a rule is drawn; this is moved.
    <div
      aria-label={title}
      aria-orientation={isAcross ? 'horizontal' : 'vertical'}
      aria-valuemin={least}
      aria-valuenow={division[part] ?? measured}
      className={`absolute z-4 touch-none select-none hover:bg-ice-l focus-visible:bg-ice-l active:bg-ice-l ${place}`}
      onDoubleClick={() => setDivision(part, undefined)}
      onFocus={({ currentTarget }) => setMeasured(sizeOf(part, currentTarget))}
      onKeyDown={(event) => {
        const way = keysOf(isAcross).get(event.key);
        if (way !== undefined) {
          event.preventDefault();
          resize(event.currentTarget, sizeOf(part, event.currentTarget) + way * grows * keyStep);
        }
      }}
      onPointerDown={(event) => {
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          from.current = {
            at: at(event),
            size: sizeOf(part, event.currentTarget),
            hasMoved: false,
          };
        }
      }}
      onPointerMove={(event) => {
        const began = from.current;
        // The browser may take the pointer back, with no release to hear.
        const isDragged = event.currentTarget.hasPointerCapture(event.pointerId);
        if (isDragged && began !== undefined && (began.hasMoved || at(event) !== began.at)) {
          began.hasMoved = true;
          resize(event.currentTarget, began.size + (at(event) - began.at) * grows);
        }
      }}
      role="separator"
      tabIndex={0}
    />
  );
}
