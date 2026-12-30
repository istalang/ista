/**
 * Whether the explorer is open, and how it stands: beside the code, or over it as a drawer where
 * the page is a phone's width. A button (explorer-place.tsx) and ⌘B, Ctrl+B elsewhere, open and
 * close it.
 *
 * - **Open at first where the page is wide,** closed where it would leave the code little room;
 *   what a person chose is kept (../../layout/sizes.ts). A drawer is never kept open: it covers the
 *   code.
 */

import { type RefObject, useEffect, useRef, useState } from 'react';
import { usePageState } from '../../../kit/page-state.ts';
import { useDivision } from '../../layout/sizes.ts';

/** The page's widths at which its layout changes, as page.css has them. */
const wide = 1100;
const phone = 760;

/** The width of the page `at` stands in; none before it is measured. */
function usePageWidth(at: RefObject<Element | null>): number | undefined {
  const [width, setWidth] = useState<number | undefined>(undefined);
  useEffect(() => {
    const frame = at.current?.closest('[data-ista-frame]');
    if (frame === null || frame === undefined) {
      return;
    }
    const observer = new ResizeObserver(() => setWidth(frame.clientWidth));
    observer.observe(frame);
    return () => observer.disconnect();
  }, [at]);
  return width;
}

/** How the explorer of the page `at` stands in is open, and what opens and closes it. */
export function useExplorerOpen(at: RefObject<Element | null>): {
  readonly isOpen: boolean;
  readonly isDrawer: boolean;
  readonly toggle: () => void;
  /** A file was opened from it: a drawer gives way. */
  readonly give: () => void;
} {
  const width = usePageWidth(at);
  const [{ hasExplorer }, setDivision] = useDivision();
  const [isDrawn, setIsDrawn] = usePageState('files:drawn', false);
  // Before it is measured, and where nothing measures it, the page is taken for a wide one.
  const isDrawer = width !== undefined && width > 0 && width <= phone;
  const isWide = width === undefined || width === 0 || width > wide;
  const isOpen = isDrawer ? isDrawn : (hasExplorer ?? isWide);
  const toggle = () => {
    if (isDrawer) {
      setIsDrawn(!isOpen);
    } else {
      setDivision('hasExplorer', !isOpen);
    }
  };
  const latest = useRef(toggle);
  latest.current = toggle;
  useEffect(() => {
    const isMac = globalThis.navigator.userAgent.includes('Mac');
    const pressed = (event: KeyboardEvent) => {
      // On a Mac, Ctrl+B is the caret's own, one letter back.
      const isAsked = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (isAsked && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) {
          latest.current();
        }
      }
    };
    const { document } = globalThis;
    document.addEventListener('keydown', pressed, { capture: true });
    return () => document.removeEventListener('keydown', pressed, { capture: true });
  }, []);
  return { isOpen, isDrawer, toggle, give: () => setIsDrawn(false) };
}
