/**
 * The clock's menu, open or not (frame/timeline/clock/clock-menu.tsx): the page's own, by a key,
 * so what names the clock elsewhere, a wait on a timer in the debugger, opens the one way there is
 * to move it instead of drawing a second.
 *
 * What is kept is the run it was opened in, never "open": whether it is open is read off that and
 * whether the clock can be moved, so a run's end shuts it and the next run finds it shut, with
 * nothing told to clean up.
 */

import { framePanelIds, type Viewed } from '@istalang/ista/playground';
import { usePageState } from '../../kit/page-state.ts';
import type { BaseSession } from '../base-session.ts';

const clockMenuKey = 'clock:menu';

/**
 * Whether the clock can be moved by hand: it tells a time to a run that is live. Before a first
 * start no program reads it, as once the run is over.
 */
const canMoveClock = ({ clock, run }: Viewed): boolean =>
  clock !== undefined && run?.life === 'live';

export interface ClockMenu {
  readonly canMove: boolean;
  readonly isOpen: boolean;
  readonly setIsOpen: (isOpen: boolean) => void;
  /**
   * Opens it from anywhere on the page: the timeline shown, its menu open. None where the clock
   * can be moved no more, so nothing leads to a menu that would not open.
   */
  readonly ask: (() => void) | undefined;
}

export function useClockMenu({ open, now }: Pick<BaseSession, 'open' | 'now'>): ClockMenu {
  const [openedIn, setOpenedIn] = usePageState<number | undefined>(clockMenuKey, undefined);
  const canMove = canMoveClock(now);
  const setIsOpen = (isOpen: boolean) => setOpenedIn(isOpen ? now.run?.run : undefined);
  return {
    canMove,
    isOpen: canMove && openedIn === now.run?.run,
    setIsOpen,
    ask: canMove
      ? () => {
          open(framePanelIds.timeline);
          setIsOpen(true);
        }
      : undefined,
  };
}
