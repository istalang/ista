/**
 * A button that is an icon alone: one square, one hover and one tooltip saying what it does, for
 * every one of the page's and the panels' (to close a tab or a dialog, to clear the logs, to make
 * a file, a row's menu, a breakpoint's switch).
 *
 * - **Sized by where it stands,** never by its caller's classes: in a row of a list, in a bar or a
 *   head, at a dialog's corner.
 * - **One size under a finger,** 44 pixels wherever it stands: a phone's rows and bars are that
 *   high already.
 * - **One that stands in a row may show with it** (`shows`): only while the pointer is on the row
 *   (the row is the `group`), the keys are on it or what it opened is open; always on a phone,
 *   which has no pointer to rest.
 * - In a row it darkens further at the pointer than elsewhere: the row under it is marked already.
 */

import type { ReactNode } from 'react';
import { TippedButton } from './tipped-button.tsx';

const sizes = {
  row: 'size-5 rounded hover:bg-line',
  bar: 'size-6 rounded-md hover:bg-hover',
  corner: 'size-8 rounded-md hover:bg-hover',
} as const;

const shown = {
  always: '',
  withRow:
    'opacity-0 group-hover:opacity-100 data-[focus-visible]:opacity-100 aria-expanded:opacity-100 small:opacity-100',
} as const;

export function IconButton({
  said,
  stands,
  shows = 'always',
  isDisabled,
  isPressed,
  onPress,
  children,
}: {
  /** What it does: its name to a reader, and its tooltip. */
  readonly said: string;
  /** Where it stands, which sizes it. */
  readonly stands: keyof typeof sizes;
  readonly shows?: keyof typeof shown;
  readonly isDisabled?: boolean;
  /** Whether it is on, for one that turns something on and off. */
  readonly isPressed?: boolean;
  /** None for one that opens a menu: the menu hears the press (`CardMenu`). */
  readonly onPress?: () => void;
  /** Its icon. */
  readonly children: ReactNode;
}): ReactNode {
  return (
    <TippedButton
      className={`grid flex-none cursor-pointer place-items-center border-0 bg-transparent p-0 text-mute outline-none hover:text-ink disabled:cursor-default disabled:text-line3 data-[focus-visible]:text-ink small:size-11 ${sizes[stands]} ${shown[shows]}`}
      said={said}
      {...(isDisabled === undefined ? {} : { isDisabled })}
      {...(isPressed === undefined ? {} : { isPressed })}
      {...(onPress === undefined ? {} : { onPress })}
    >
      {children}
    </TippedButton>
  );
}
