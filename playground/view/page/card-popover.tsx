/**
 * The card a control opens over the page, a menu or a few things to do: one look for every one of
 * them, drawn inside the frame its control stands in (frame-portal.ts). A caller says how wide it
 * is and where it stands by its control; what is in it is the caller's: the menu's
 * (card-menu.tsx) or the dialog's (card-dialog.tsx). One whose being open outlives its control
 * (the clock's menu, opened from another panel) is drawn once the frame is known, never before
 * (frame-portal.ts).
 */

import type { ReactNode } from 'react';
import { Popover, type PopoverProps } from 'react-aria-components';
import type { useFramePortal } from '../../kit/place/frame-portal.ts';

const card = 'border border-line2 bg-card shadow-[0_14px_40px_oklch(0.1_0.01_250/0.45)]';

export function CardPopover({
  portal,
  sized,
  children,
  ...popover
}: Omit<PopoverProps, 'className' | 'children' | 'UNSTABLE_portalContainer'> & {
  /** Where it is drawn: the frame of its control (`useFramePortal`); none before it is known. */
  readonly portal: ReturnType<typeof useFramePortal>['portal'];
  /** Its width, corners and padding. */
  readonly sized: string;
  readonly children: ReactNode;
}): ReactNode {
  if (portal === undefined) {
    return null;
  }
  return (
    <Popover className={`${card} ${sized}`} {...popover} {...portal}>
      {children}
    </Popover>
  );
}
