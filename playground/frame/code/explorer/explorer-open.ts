/**
 * Whether the explorer is open, and how it stands: beside the code, or over it as a drawer where
 * the page is a phone's width. A button (explorer-place.tsx) and ⌘B, Ctrl+B elsewhere, open and
 * close it.
 *
 * - **Open at first where the page is wide,** closed where it would leave the code little room;
 *   what a person chose is kept (../../layout/sizes.ts). A drawer is never kept open: it covers the
 *   code.
 */

import type { RefObject } from 'react';
import { usePageState } from '../../../kit/page-state.ts';
import { usePageKey } from '../../../view/page-key.ts';
import { useDivision } from '../../layout/sizes.ts';
import { useWidth } from '../../layout/use-width.ts';

/** What opens and closes it from the keyboard. */
export const explorerKeys = 'Mod+B';

/** The page's widths at which its layout changes, as page.css has them. */
const wide = 1100;
const phone = 760;

/** How the explorer is open on the page whose whole width `page` has, and what opens and closes it. */
export function useExplorerOpen(page: RefObject<Element | null>): {
  readonly isOpen: boolean;
  readonly isDrawer: boolean;
  readonly toggle: () => void;
  /** A file was opened from it: a drawer gives way. */
  readonly give: () => void;
} {
  const width = useWidth(page);
  const [{ hasExplorer }, setDivision] = useDivision();
  const [isDrawn, setIsDrawn] = usePageState('files:drawn', false);
  // Where nothing measures it, the page is taken for a wide one.
  const isDrawer = width !== undefined && width <= phone;
  const isWide = width === undefined || width > wide;
  const isOpen = isDrawer ? isDrawn : (hasExplorer ?? isWide);
  const toggle = () => {
    if (isDrawer) {
      setIsDrawn(!isOpen);
    } else {
      setDivision('hasExplorer', !isOpen);
    }
  };
  usePageKey(explorerKeys, toggle);
  return { isOpen, isDrawer, toggle, give: () => setIsDrawn(false) };
}
