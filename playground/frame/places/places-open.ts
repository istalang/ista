/**
 * What is open at each place of the page (docs/arch/playground-plugins.md, Places), and the one
 * way a panel is shown wherever it stands: its side panel opened and its section unfolded, its
 * tab of the bottom panel chosen, its tab of the main area opened at the item.
 *
 * - **One side panel at a time,** open at first where the page is wide; pressing the open one's
 *   icon shuts it. Which, and whether it is shut, is a person's choice the browser keeps
 *   (sized/sizes.ts).
 * - **On a phone's width the side panel is a drawer** over the main area, never kept open: it
 *   covers the code, and gives way once something was opened from it.
 */

import { framePanelIds } from '@istalang/ista/playground';
import { type RefObject, useSyncExternalStore } from 'react';
import { usePageState } from '../../kit/page-state.ts';
import { usePageKey } from '../../view/page/page-key.ts';
import type { OpenFiles } from '../code/open-files.ts';
import { useWidth } from '../layout/use-width.ts';
import {
  type MainTabs,
  noTabs,
  type PanelTab,
  tabClosed,
  tabInFront,
  tabShown,
} from './main/main-tabs.ts';
import type { PanelShown } from './panels-listed.ts';
import { type PanelsPlaced, type SidePanel, standingOf } from './panels-placed.ts';
import { useDivision } from './sized/sizes.ts';

/** The keys that open and shut a panel from anywhere on the page, by the panel's key. */
export const panelKeys: Readonly<Record<string, string>> = { [framePanelIds.files]: 'Mod+B' };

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
  /** The tab of the bottom panel chosen; none with no panel there. */
  readonly bottom: PanelShown | undefined;
  readonly chooseBottom: (key: string) => void;
  /** The panels' tabs of the main area, and the one in front of the code, if one is. */
  readonly tabs: readonly PanelTab[];
  readonly front: PanelTab | undefined;
  readonly closeTab: (id: string) => void;
  /** Shows the panel `key` wherever it stands, at `item` where it is given one. */
  readonly show: (key: string, item?: unknown) => void;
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
 * What is open of `placed` on the page whose whole width `page` has; `files` are the files open,
 * which a panel's tab stands in front of until one of them is looked at.
 */
export function usePlacesOpen(
  placed: PanelsPlaced,
  page: RefObject<Element | null>,
  files: OpenFiles,
): PlacesOpen {
  const { looked } = useSyncExternalStore(files.subscribe, files.get);
  const { openSide, ...side } = useSideOpen(placed.sides, page);
  const [folded, setFolded] = usePageState('sections:folded', none);
  const [bottomTab, setBottomTab] = usePageState<string | undefined>('bottom:tab', undefined);
  const [held, setHeld] = usePageState<MainTabs>('main:tabs', noTabs);
  const fold = (section: string, isFolded: boolean) =>
    setFolded((before) => {
      const next = new Set(before);
      if (isFolded) {
        next.add(section);
      } else {
        next.delete(section);
      }
      return next;
    });
  usePageKey(panelKeys[framePanelIds.files], () => side.toggleSide(framePanelIds.files));
  const listed = {
    ...held,
    tabs: held.tabs.filter(({ key }) => standingOf(placed, key)?.at === 'main'),
  };
  return {
    ...side,
    isFolded: (section) => folded.has(section),
    fold,
    bottom: placed.bottom.find(({ key }) => key === bottomTab) ?? placed.bottom[0],
    chooseBottom: setBottomTab,
    tabs: listed.tabs,
    front: tabInFront(listed, looked),
    closeTab: (id) => setHeld((before) => tabClosed(before, id)),
    show: (key, item) => {
      const standing = standingOf(placed, key);
      if (standing?.at === 'side') {
        openSide(standing.side);
        if (standing.section !== undefined) {
          fold(standing.section, false);
        }
      } else if (standing?.at === 'bottom') {
        setBottomTab(key);
      } else if (standing?.at === 'main') {
        setHeld((before) => tabShown(before, { key, item }, files.get().looked));
        side.leaveDrawer();
      }
    },
  };
}
