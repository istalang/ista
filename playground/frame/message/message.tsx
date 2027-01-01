/** The page's one message, drawn under the header with its answers (the canvas, Messages). */

import type { ReactNode } from 'react';
import { Button, type ButtonTone } from '../../kit/blocks/buttons/button.tsx';
import type { StripShown } from './strip.ts';

/** A message drawn under the header: what it says, and what can be done about it. */
export interface Message {
  readonly tone: StripShown['tone'];
  /** Set on what a press did (strip.ts). */
  readonly isNote?: true;
  readonly words: string;
  readonly actions: readonly {
    readonly title: string;
    readonly tone: ButtonTone;
    readonly press: () => void;
  }[];
}

/** What the page's own source asks the person before it goes on: the frame's one message while it stands. */
export type SourceQuestion = Omit<Message, 'tone'>;

const stripTones: Readonly<Record<StripShown['tone'], string>> = {
  plain: 'border-line bg-raise',
  fail: 'border-err-l bg-err-t',
  you: 'border-amber-l bg-amber-t',
  wait: 'border-ice-l bg-ice-t',
};

export function Strip({ tone, words, actions, isNote }: Message): ReactNode {
  // A note of a press lies over the page: pushing it down would move the code under the eye.
  const place = isNote
    ? 'absolute inset-x-3 bottom-full z-5 mb-2 rounded-lg border shadow-[0_8px_28px_oklch(0.1_0.01_250/0.5)]'
    : 'border-b';
  return (
    <div
      className={`flex flex-wrap items-center gap-3 px-4 py-2 text-[13.5px] text-ink ${place} ${stripTones[tone]}`}
      role="status"
    >
      <span className="min-w-[220px] flex-1">{words}</span>
      {actions.map(({ title, tone: its, press }) => (
        <Button key={title} onPress={press} tone={its}>
          {title}
        </Button>
      ))}
    </div>
  );
}
