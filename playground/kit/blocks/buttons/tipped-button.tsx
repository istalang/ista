/**
 * A button that says what it does in a tooltip, with the key that presses it from anywhere on the
 * page: one for the run's controls, the side panels' icons and every button that is an icon alone
 * (icon-button.tsx), so another says it the same way. The key is said here and bound by whoever
 * owns what it does (`usePageKey`).
 *
 * In the kit, not the page's own widgets: the panels draw with it, and a panel is built from the
 * kit alone.
 */

import type { ReactNode } from 'react';
import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';
import { useFramePortal } from '../../place/frame-portal.ts';
import { keyWords } from '../../words/keys.ts';

/** How long the pointer rests on a button before its tooltip is shown, in milliseconds. */
const rest = 500;

export function TippedButton({
  said,
  from,
  keys,
  placement,
  className,
  isDisabled = false,
  isPressed,
  isExpanded,
  onPress,
  children,
}: {
  /** What it does: its name to a reader, and its tooltip. */
  readonly said: string;
  /** Whose it is, where that is not the page's own: said after it, quieter. */
  readonly from?: string;
  /** The key that presses it: `F10`, `Mod+B`. */
  readonly keys?: string;
  readonly placement?: 'right';
  readonly className: string;
  readonly isDisabled?: boolean;
  /** Whether it is on, for one that turns something on and off. */
  readonly isPressed?: boolean;
  /** Whether what it opens over the page is open, for one that opens something. */
  readonly isExpanded?: boolean;
  /** None for one that opens a menu: the menu hears the press (`CardMenu`). */
  readonly onPress?: () => void;
  readonly children: ReactNode;
}): ReactNode {
  const { placed, portal } = useFramePortal();
  return (
    <TooltipTrigger delay={rest}>
      <Button
        aria-label={said}
        className={className}
        isDisabled={isDisabled}
        ref={placed}
        {...(onPress === undefined ? {} : { onPress })}
        {...(from === undefined ? {} : { 'aria-description': `From ${from}` })}
        {...(isPressed === undefined ? {} : { 'aria-pressed': isPressed })}
        {...(isExpanded === undefined ? {} : { 'aria-expanded': isExpanded })}
        {...(keys === undefined ? {} : { 'aria-keyshortcuts': keys })}
      >
        {children}
      </Button>
      <Tooltip
        className="max-w-[280px] rounded-md border border-line2 bg-raise px-2.5 py-1.5 text-[12.5px] text-text"
        offset={6}
        {...(placement === undefined ? {} : { placement })}
        {...portal}
      >
        {said}
        {from === undefined ? null : <span className="ml-2 text-mute">{from}</span>}
        {keys === undefined ? null : (
          <span className="ml-2 font-mono text-mute">{keyWords(keys)}</span>
        )}
      </Tooltip>
    </TooltipTrigger>
  );
}
