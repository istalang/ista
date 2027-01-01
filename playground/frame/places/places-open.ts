/**
 * What is open at each place of the page (docs/arch/playground-plugins.md, Where a panel stands), and the one
 * way a panel is shown wherever it stands: its side panel opened and its section unfolded, its
 * tab of the bottom panel chosen, its tab of the main area opened at the item.
 *
 * - **One side panel at a time,** open at first where the page is wide; pressing the open one's
 *   icon shuts it. Which, and whether it is shut, is a person's choice the browser keeps
 *   (sized/sizes.ts).
 * - **The bottom panel shut keeps its bar:** the run's buttons are drawn there, and its tabs are
 *   the way back for whoever has no key. Kept by the browser as the side panel's is.
 * - **On a phone's width the side panel is a drawer** over the main area, never kept open: it
 *   covers the code, and gives way once something was opened from it.
 */

import { framePanelIds } from '@istalang/ista/playground';
import { type RefObject, useState } from 'react';
import { usePageState } from '../../kit/page-state.ts';
import { usePageKey } from '../../view/page/page-key.ts';
import { useWidth } from '../layout/use-width.ts';
import type { MainOpen } from './main/main-open.ts';
import type { PanelShown } from './panels-listed.ts';
import { type PanelsPlaced, type SidePanel, standsAt } from './panels-placed.ts';
import { useDivision } from './sized/sizes.ts';

/** The keys that open and shut the files' side panel from anywhere on the page: the one panel with keys of its own. */
const FILES_KEYS = 'Mod+B';

/** The keys that shut the bottom panel and open it again, an editor's own for its panel there. */
const BOTTOM_KEYS = 'Ctrl+`';

/** The keys that open and shut the panel keyed `key`, as its icon says them; none for most. */
export const panelKeysOf = (key: string): string | undefined =>
  key === framePanelIds.files ? FILES_KEYS : undefined;

/** The page's widths at which its layout changes, as page.css has them. */
const wide = 1100;
const phone = 760;

export interface PlacesOpen {
  /** The side panel open; none while it is shut. */
  readonly side: SidePanel | undefined;
  /** Whether the side panel is drawn over the main area. */
  readonly isDrawer: boolean;
  /** Opens the side panel `key`, or shuts it if it is the one open. */
  readonly toggleSide: (key: string) => void;
  /** Something was opened from a drawer, or it was left: it gives way. */
  readonly leaveDrawer: () => void;
  readonly isFolded: (section: string) => boolean;
  readonly fold: (section: string, isFolded: boolean) => void;
  /**
   * The section last asked for, by `show` or by its head, until whoever draws it brought it in
   * sight (`sighted`): asked for is not "drawn unfolded", which every section of a panel opened is.
   */
  readonly asked: string | undefined;
  readonly sighted: () => void;
  /** The tab of the bottom panel chosen; none with no panel there. */
  readonly bottom: PanelShown | undefined;
  /** Whether the bottom panel is shut: its bar stays, with its tabs and the run's buttons. */
  readonly isBottomShut: boolean;
  /** Shows the tab `key` of the bottom panel, opening it where it is shut. */
  readonly chooseBottom: (key: string) => void;
  /** Shows the panel `key` wherever it stands, at `item` where it is given one; false where no panel is keyed so. */
  readonly show: (key: string, item?: unknown) => boolean;
}

const none: ReadonlySet<string> = new Set();

/** The side panel open of `sides`, and how it is opened and shut, on the page `page` measures. */
function useSideOpen(sides: readonly SidePanel[], page: RefObject<Element | null>) {
  const width = useWidth(page);
  const [{ sidePanel, isSideShut }, setDivision] = useDivision();
  const [isDrawn, setIsDrawn] = usePageState('side:drawn', false);
  // Where nothing measures it, the page is taken for a wide one.
  const isDrawer = width !== undefined && width <= phone;
  const isOpen = isDrawer ? isDrawn : !(isSideShut ?? (width !== undefined && width <= wide));
  const chosen = sides.find(({ panel }) => panel.key === sidePanel) ?? sides[0];
  const openSide = (key: string) => {
    setDivision('sidePanel', key);
    if (isDrawer) {
      setIsDrawn(true);
    } else {
      setDivision('isSideShut', false);
    }
  };
  const shut = () => (isDrawer ? setIsDrawn(false) : setDivision('isSideShut', true));
  return {
    side: isOpen ? chosen : undefined,
    isDrawer,
    openSide,
    toggleSide: (key: string) => (isOpen && chosen?.panel.key === key ? shut() : openSide(key)),
    leaveDrawer: () => setIsDrawn(false),
  };
}

/**
 * What is open of `placed` on the page whose whole width `page` has; `tabs` are the main area's,
 * where a panel standing there is shown.
 */
export function usePlacesOpen(
  placed: PanelsPlaced,
  page: RefObject<Element | null>,
  tabs: MainOpen,
): PlacesOpen {
  const { openSide, ...side } = useSideOpen(placed.sides, page);
  const [folded, setFolded] = usePageState('sections:folded', none);
  const [bottomTab, setBottomTab] = usePageState<string | undefined>('bottom:tab', undefined);
  const [{ isBottomShut = false }, setDivision] = useDivision();
  const [asked, setAsked] = useState<string>();
  const chooseBottom = (key: string) => {
    setBottomTab(key);
    setDivision('isBottomShut', undefined);
  };
  const fold = (section: string, isFolded: boolean) => {
    setAsked(isFolded ? undefined : section);
    setFolded((before) => {
      const next = new Set(before);
      if (isFolded) {
        next.add(section);
      } else {
        next.delete(section);
      }
      return next;
    });
  };
  usePageKey(FILES_KEYS, () => side.toggleSide(framePanelIds.files));
  usePageKey(BOTTOM_KEYS, () => setDivision('isBottomShut', isBottomShut ? undefined : true));
  return {
    ...side,
    isFolded: (section) => folded.has(section),
    fold,
    asked,
    sighted: () => setAsked(undefined),
    bottom: placed.bottom.find(({ key }) => key === bottomTab) ?? placed.bottom[0],
    isBottomShut,
    chooseBottom,
    show: (key, item) => {
      const standing = standsAt(placed, key);
      if (standing?.at === 'side') {
        openSide(standing.side);
        if (standing.section !== undefined) {
          fold(standing.section, false);
        }
      } else if (standing?.at === 'bottom') {
        chooseBottom(key);
      } else if (standing?.at === 'main') {
        tabs.showPanel(key, item);
        side.leaveDrawer();
      }
      return standing !== undefined;
    },
  };
}
