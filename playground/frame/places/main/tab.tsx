/**
 * A tab of the main area (main-open.ts), whatever it shows: a file's, which the code's pane draws,
 * or a panel's. One look for both, so it knows neither: what a tab says of itself is its
 * children, and what it marks in its cross's place is given.
 */

import { type ReactNode, useEffect, useRef } from 'react';
import { ActionIcon } from '../../../kit/blocks/icon.tsx';

/** A tab of the main area, whatever it shows: what names it, and the cross that closes it. */
export function Tab({
  isShown,
  name,
  hint,
  tone = '',
  isPreview = false,
  onShow,
  onKeep,
  onClose,
  mark,
  children,
}: {
  readonly isShown: boolean;
  /** What stands where its cross is until the pointer is over the tab, which it keeps in sight. */
  readonly mark?: ReactNode;
  /** What it is called, by which its cross is named. */
  readonly name: string;
  /** What it is in full, said as the pointer rests on it. */
  readonly hint?: string;
  /** The classes of its words, where they are not the usual ones. */
  readonly tone?: string;
  readonly isPreview?: boolean;
  readonly onShow: () => void;
  /** A second press: what is only looked at is kept. */
  readonly onKeep?: () => void;
  readonly onClose: () => void;
  /** What it shows of itself: its words, and what stands beside them. */
  readonly children: ReactNode;
}): ReactNode {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isShown) {
      place.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [isShown]);
  const usual = isShown ? 'text-ink' : 'text-mute';
  return (
    <div
      className={`group flex flex-none items-center border-line border-r pr-1 ${isShown ? 'bg-code shadow-[inset_0_2px_0_var(--color-ice)]' : 'bg-pane hover:bg-hover'}`}
      ref={place}
    >
      <button
        aria-pressed={isShown}
        className={`flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap border-0 bg-transparent pr-1.5 pl-3 font-mono text-[12.5px] small:min-h-11 ${isPreview ? 'italic' : ''} ${tone === '' ? usual : tone}`}
        data-preview={isPreview}
        onAuxClick={({ button }) => {
          if (button === 1) {
            onClose();
          }
        }}
        onClick={onShow}
        onDoubleClick={onKeep}
        title={hint}
        type="button"
      >
        {children}
      </button>
      <button
        aria-label={`Close ${name}`}
        className={`grid size-5 cursor-pointer place-items-center rounded border-0 bg-transparent text-mute hover:bg-line hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 small:size-9 small:opacity-100 ${isShown || mark !== undefined ? '' : 'opacity-0'}`}
        onClick={onClose}
        type="button"
      >
        {mark === undefined ? null : <span className="contents group-hover:hidden">{mark}</span>}
        <span className={mark === undefined ? 'contents' : 'hidden group-hover:contents'}>
          <ActionIcon name="close" />
        </span>
      </button>
    </div>
  );
}
