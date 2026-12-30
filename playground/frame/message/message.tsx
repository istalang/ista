/** The page's one message, drawn under the header with its answers (the canvas, Messages). */

import type { ReactNode } from 'react';
import { Button, type ButtonTone } from '../../kit/blocks/button.tsx';
import type { StripShown } from './strip.ts';

/** A message drawn under the header: what it says, and what can be done about it. */
export interface Message {
  readonly tone: StripShown['tone'];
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

export function Strip({ tone, words, actions }: Message): ReactNode {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 border-b px-4 py-2 text-[13.5px] text-ink ${stripTones[tone]}`}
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
