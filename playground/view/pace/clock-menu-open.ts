/**
 * Whether the clock's menu is open (frame/timeline/clock/clock-menu.tsx): the page's own, by a key,
 * so what names the clock elsewhere, a wait on a timer in the debugger, opens the one way there is
 * to move it instead of drawing a second.
 */

import { framePanelIds } from '@istalang/ista/playground';
import { usePageState } from '../../kit/page-state.ts';
import type { BaseSession } from '../base-session.ts';

const clockMenuKey = 'clock:menu';

export interface ClockMenu {
  readonly isOpen: boolean;
  readonly setIsOpen: (isOpen: boolean) => void;
  /** Opens it from anywhere on the page: the timeline shown, its menu open. */
  readonly ask: () => void;
}

export function useClockMenu({ open }: Pick<BaseSession, 'open'>): ClockMenu {
  const [isOpen, setIsOpen] = usePageState<boolean>(clockMenuKey, false);
  return {
    isOpen,
    setIsOpen,
    ask: () => {
      open(framePanelIds.timeline);
      setIsOpen(true);
    },
  };
}
