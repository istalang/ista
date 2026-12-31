/**
 * The edge of a part of the page, by which it is resized (sizes.ts): dragged, moved by
 * the arrow keys, and pressed twice for the size the page gives it. A separator, as a window
 * splitter is.
 *
 * The size is read off the page: a part never set, whose size is the page's own, is dragged from
 * where it stands, and its edge tells the size it is drawn at and the most it may be (`useDrawn`),
 * never the least it could be, nor one set that the page's box holds it short of.
 */

import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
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
  side: {
    title: 'Width of the side panel',
    isAcross: false,
    grows: 1,
    place: '-right-[3px] inset-y-0 w-[7px] cursor-col-resize small:hidden',
  },
  bottom: {
    title: 'Height of the bottom panel',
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
  const box = edge.closest(`[data-part=${part}]`)?.getBoundingClientRect();
  return Math.round((edges[part].isAcross ? box?.height : box?.width) ?? limits[part].least);
}

/** The most `part` may be, in pixels, by the page's own box; none where the page is not measured. */
function roomOf(part: Part, edge: HTMLElement): number | undefined {
  const page = edge.closest('[data-ista-frame]')?.getBoundingClientRect();
  const room = Math.round(
    ((edges[part].isAcross ? page?.height : page?.width) ?? 0) * limits[part].most,
  );
  return room > 0 ? room : undefined;
}

interface Drawn {
  /** None where the part is not measured (a page not laid out). */
  readonly size: number | undefined;
  readonly most: number | undefined;
}

const notDrawn: Drawn = { size: undefined, most: undefined };

/** How `part` is drawn, whose edge `edge` is, read again whenever it or the page's box is resized. */
function useDrawn(part: Part, edge: RefObject<HTMLElement | null>): Drawn {
  const [drawn, setDrawn] = useState(notDrawn);
  useLayoutEffect(() => {
    const held = edge.current;
    const sized = held?.closest(`[data-part=${part}]`);
    if (held === null || sized === null || sized === undefined) {
      return;
    }
    const measure = () => {
      const size = sizeOf(part, held);
      setDrawn({ size: size > 0 ? size : undefined, most: roomOf(part, held) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(sized);
    const page = held.closest('[data-ista-frame]');
    if (page !== null) {
      observer.observe(page);
    }
    return () => observer.disconnect();
  }, [part, edge]);
  return drawn;
}

/** The edge of `part`, placed in the element whose size it sets (`data-part`). */
export function Edge({ part }: { readonly part: Part }): ReactNode {
  const [division, setDivision] = useDivision();
  const { title, isAcross, grows, place } = edges[part];
  const { least } = limits[part];
  const edge = useRef<HTMLDivElement | null>(null);
  const drawn = useDrawn(part, edge);
  /** Where the last drag began, the size there, and whether it moved: a press alone sets no size. */
  const from = useRef<
    { readonly at: number; readonly size: number; hasMoved: boolean } | undefined
  >(undefined);
  const resize = (edge: HTMLElement, size: number) => {
    // A page not measured gives no room to hold it to.
    const held = Math.min(size, roomOf(part, edge) ?? size);
    setDivision(part, Math.round(Math.max(least, held)));
  };
  const at = ({ clientX, clientY }: PointerEvent) => (isAcross ? clientY : clientX);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a rule is drawn; this is moved.
    <div
      aria-label={title}
      aria-orientation={isAcross ? 'horizontal' : 'vertical'}
      aria-valuemax={drawn.most}
      aria-valuemin={least}
      aria-valuenow={drawn.size ?? division[part] ?? least}
      className={`absolute z-4 touch-none select-none hover:bg-ice-l focus-visible:bg-ice-l active:bg-ice-l ${place}`}
      onDoubleClick={() => setDivision(part, undefined)}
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
      ref={edge}
      role="separator"
      tabIndex={0}
    />
  );
}
