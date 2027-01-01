/**
 * The page's buttons (the canvas, Blocks: actions): one shape, its tone saying what a press does,
 * and the link, for what only goes somewhere.
 *
 * - **Amber is the person answering for the outside world, ice the program's own:** `you` sends
 *   an answer, `primary` starts or moves the program, `bad` crashes or ends something.
 * - Under 760px every target is 44px tall (the canvas's small width).
 * - **Two buttons joined are still two** (the canvas, RunStates): each keeps its own border, their
 *   corners square where they meet, the second as narrow as the arrow it holds.
 */

import type { ReactNode } from 'react';
import { Button as AriaButton } from 'react-aria-components';

export type ButtonTone = 'plain' | 'primary' | 'you' | 'fail' | 'ghost';

const shape =
  'inline-flex min-h-8 cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-lg border py-[5px] text-[13px] font-medium disabled:cursor-default disabled:opacity-45 small:min-h-11';

const tones: Readonly<Record<ButtonTone, string>> = {
  plain: 'border-line2 bg-raise text-ink hover:border-line3 hover:bg-hover',
  primary: 'border-ice bg-ice text-on hover:brightness-108',
  you: 'border-amber bg-amber text-on hover:brightness-108',
  fail: 'border-err-l bg-transparent text-err',
  ghost: 'border-transparent bg-transparent text-mute hover:bg-raise hover:text-ink',
};

/** Which of two joined buttons it is: the one that says what the pair does, or the arrow after it. */
export type ButtonPart = 'first' | 'arrow';

/** Its corners and its padding as it stands, alone or joined: one padding each, never two to choose between. */
const stands: Readonly<Record<ButtonPart | 'alone', string>> = {
  alone: 'px-3',
  first: 'rounded-r-none px-3',
  arrow: 'w-[30px] rounded-l-none px-0',
};

export function Button({
  tone = 'plain',
  part,
  onPress,
  isSubmit = false,
  isDisabled = false,
  label,
  children,
}: {
  readonly tone?: ButtonTone;
  /** Where it is one of two joined; a button alone, without it. */
  readonly part?: ButtonPart;
  /** What a press does; none where it opens what it is the trigger of, which the press is then. */
  readonly onPress?: () => void;
  /** Whether it sends the form it stands in, as Enter in a field of it does. */
  readonly isSubmit?: boolean;
  readonly isDisabled?: boolean;
  /** Its name where its content is no text. */
  readonly label?: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <AriaButton
      className={`${shape} ${tones[tone]} ${stands[part ?? 'alone']}`}
      isDisabled={isDisabled}
      type={isSubmit ? 'submit' : 'button'}
      {...(onPress === undefined ? {} : { onPress })}
      {...(label === undefined ? {} : { 'aria-label': label })}
    >
      {children}
    </AriaButton>
  );
}

const link =
  'cursor-pointer border-0 bg-transparent px-0 py-0.5 text-left text-[13px] underline underline-offset-[3px]';

/** What goes somewhere: a source line, a context, another panel. `old` where its line may have moved. */
export function LinkButton({
  onPress,
  old = false,
  children,
}: {
  readonly onPress: () => void;
  readonly old?: boolean;
  readonly children: ReactNode;
}): ReactNode {
  const tone = old
    ? 'text-mute decoration-line3 decoration-dotted'
    : 'text-ice decoration-ice-l hover:decoration-ice';
  return (
    <AriaButton className={`${link} ${tone}`} onPress={onPress}>
      {children}
    </AriaButton>
  );
}
