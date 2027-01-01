/**
 * The timeline's line under the pointer (../seek.ts says where it goes): from the press on the
 * ruler to its end, held whole by the ruler however far the pointer strays.
 *
 * **The box scrolls by the drag alone.** Near an edge it goes on under a pointer held still, the
 * faster the nearer, so a run wider than the box is dragged over in one go. The line kept in sight
 * (tracks.tsx) would move what is under the pointer by half a box at once, and the line with it.
 */

import { type PointerEvent, type RefObject, useEffect, useRef } from 'react';
import type { Seek } from '../seek.ts';

/** How far inside the box the line is kept, and the box scrolled under a drag, in pixels. */
export const inSight = 48;
/** How far the box scrolls in one drawn frame with the pointer at its edge, in pixels. */
const fastest = 8;
/** How far the pointer moves before a press is a drag, in pixels. */
const strays = 3;

interface Held {
  readonly ruler: HTMLElement;
  readonly from: number;
  x: number;
  isDrag: boolean;
}

/** Between which pixels of the page the tracks in `box` are in sight, past the names of the tracks. */
export function sightOf(box: HTMLElement): { readonly left: number; readonly right: number } {
  const { left } = box.getBoundingClientRect();
  const names = box.querySelector('[data-head]')?.clientWidth ?? 0;
  return { left: left + names, right: left + box.clientWidth };
}

/** What drags the line by `seek` over the tracks in `box`: the ruler's handlers, and whether it is held. */
export function useDragging(box: RefObject<HTMLElement | null>, seek: Seek) {
  const latest = useRef(seek);
  latest.current = seek;
  const held = useRef<Held | null>(null);
  const frame = useRef(0);
  const come = ({ ruler, x }: Held) => latest.current.to(x - ruler.getBoundingClientRect().left);
  const creep = () => {
    const { current: scrolled } = box;
    const { current: its } = held;
    if (scrolled === null || its === null) {
      return;
    }
    const { left, right } = sightOf(scrolled);
    const past = Math.max(0, its.x - (right - inSight)) + Math.min(0, its.x - (left + inSight));
    if (its.isDrag && past !== 0) {
      const { scrollLeft: before } = scrolled;
      scrolled.scrollLeft += Math.max(-1, Math.min(1, past / inSight)) * fastest;
      if (scrolled.scrollLeft !== before) {
        come(its);
      }
    }
    frame.current = requestAnimationFrame(creep);
  };
  const letGo = () => {
    held.current = null;
    cancelAnimationFrame(frame.current);
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return {
    held,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button === 0) {
        const { currentTarget: ruler, clientX: x } = event;
        ruler.setPointerCapture(event.pointerId);
        event.preventDefault();
        held.current = { ruler, from: x, x, isDrag: false };
        come(held.current);
        frame.current = requestAnimationFrame(creep);
      }
    },
    onPointerMove: ({ clientX }: PointerEvent<HTMLElement>) => {
      const { current: its } = held;
      if (its !== null) {
        its.x = clientX;
        its.isDrag ||= Math.abs(clientX - its.from) > strays;
        come(its);
      }
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
  };
}
