/**
 * A card a control opens over the page that is no menu: a few things to do, a field to type in,
 * boxes to tick one after another. The page's one, beside its menu (card-menu.tsx), for the
 * clock's and the timeline's filter alike: drawn in the page's card inside the frame its control
 * stands in (card-popover.tsx), shut at Escape or a press outside.
 *
 * - **Whether it is open is its caller's,** never kept here: the clock's is opened from another
 *   panel, and the filter's stays open over a panel unmounted and mounted again.
 * - **It stands by its control's place, not by a trigger of the widget library's:** that library
 *   opens one at its trigger's press, and this one's control asks its caller.
 */

import { type ReactNode, useCallback, useRef } from 'react';
import { Dialog, type PopoverProps } from 'react-aria-components';
import { useFramePortal } from '../../kit/place/frame-portal.ts';
import { CardPopover } from './card-popover.tsx';

export function CardDialog({
  control,
  label,
  isOpen,
  onOpenChange,
  sized,
  placement,
  offset,
  children,
}: {
  /** The button that asks for it, which says whether it is open (`aria-expanded`). */
  readonly control: ReactNode;
  /** What the card is, to a reader. */
  readonly label: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** The card's width, corners and padding. */
  readonly sized: string;
  readonly placement: NonNullable<PopoverProps['placement']>;
  readonly offset: number;
  readonly children: ReactNode;
}): ReactNode {
  const { placed, portal } = useFramePortal();
  const stands = useRef<HTMLSpanElement | null>(null);
  // One callback for every render (frame-portal.ts): the span is both where the card stands and
  // what finds its frame.
  const held = useCallback(
    (span: HTMLSpanElement | null) => {
      stands.current = span;
      placed(span);
    },
    [placed],
  );
  return (
    <span className="flex flex-none" ref={held}>
      {control}
      <CardPopover
        isOpen={isOpen}
        offset={offset}
        onOpenChange={onOpenChange}
        placement={placement}
        portal={portal}
        sized={sized}
        triggerRef={stands}
      >
        <Dialog aria-label={label} className="outline-none">
          {children}
        </Dialog>
      </CardPopover>
    </span>
  );
}
