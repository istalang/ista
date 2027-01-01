/**
 * A menu a control opens over the page: the page's one, for the examples, a file's row and the
 * functions to start alike. Drawn in a card inside the frame its control stands in
 * (card-popover.tsx), walked by the arrow keys and shut at Escape or a press outside, as the
 * widget library's menu is. A caller gives the control, the card's size and place, and its items.
 *
 * - **An item is marked the same under the pointer and under the keys:** one look of where the
 *   person is, whichever menu it is.
 * - A menu is named by its control, unless the control's own name is not what the list is (`label`).
 */

import type { ReactNode } from 'react';
import { Menu, MenuItem, MenuTrigger, type PopoverProps } from 'react-aria-components';
import { useFramePortal } from '../../kit/place/frame-portal.ts';
import { CardPopover } from './card-popover.tsx';

const marked = 'cursor-pointer outline-none data-[focused]:bg-hover data-[hovered]:bg-hover';

export function CardMenu({
  trigger,
  label,
  sized,
  placement,
  offset,
  onAction,
  after,
  children,
}: {
  /** The button that opens it: one of the widget library's, or the kit's. */
  readonly trigger: ReactNode;
  readonly label?: string;
  /** The card's width, corners and padding. */
  readonly sized: string;
  readonly placement: NonNullable<PopoverProps['placement']>;
  readonly offset: number;
  /** Takes the `id` of the item pressed. */
  readonly onAction: (id: string) => void;
  /** What the card says under its items. */
  readonly after?: ReactNode;
  /** Its items, each a `CardMenuItem`. */
  readonly children: ReactNode;
}): ReactNode {
  const { placed, portal } = useFramePortal();
  return (
    <span className="flex flex-none" ref={placed}>
      <MenuTrigger>
        {trigger}
        <CardPopover offset={offset} placement={placement} portal={portal} sized={sized}>
          <Menu
            className="outline-none"
            onAction={(id) => onAction(String(id))}
            {...(label === undefined ? {} : { 'aria-label': label })}
          >
            {children}
          </Menu>
          {after}
        </CardPopover>
      </MenuTrigger>
    </span>
  );
}

export function CardMenuItem({
  id,
  shaped,
  textValue,
  children,
}: {
  readonly id: string;
  /** Its own layout, padding and type: how it is marked is the menu's. */
  readonly shaped: string;
  /** What it is found by at a letter typed, where its content is more than its words. */
  readonly textValue?: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <MenuItem
      className={`${marked} ${shaped}`}
      id={id}
      {...(textValue === undefined ? {} : { textValue })}
    >
      {children}
    </MenuItem>
  );
}
