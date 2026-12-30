/**
 * Which message the page shows (message.tsx), and what each of its answers does: what the page's
 * own code asks of the person (another example, a file to delete), else what the frame itself has
 * to say (strip.ts).
 */

import type { View, Viewed } from '@istalang/ista/playground';
import { useEffect, useRef } from 'react';
import { usePageState } from '../../kit/page-state.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { copyText } from '../browser/clipboard.ts';
import type { Message, SourceQuestion } from './message.tsx';
import { CONNECTED_AGAIN, type StripDo, type StripShown, stripOf } from './strip.ts';

/**
 * The one message: the source's question before the frame's own strip, since the person asked
 * for what it answers; a lost session before both, since nothing is done until it is back.
 */
function messageOf(
  strip: StripShown | undefined,
  does: Readonly<Record<StripDo, () => void>>,
  question: SourceQuestion | undefined,
  isLost: boolean,
): Message | undefined {
  if (question !== undefined && !isLost) {
    return { tone: 'you', ...question };
  }
  return (
    strip && {
      ...strip,
      actions: strip.actions.map(({ title, tone, does: done }) => ({
        title,
        tone,
        press: does[done],
      })),
    }
  );
}

/** The page-state key of what a press did, said in the strip. */
export const noteKey = 'note';

/**
 * Says once that a lost session is reached again: the same one, or another than the page knew,
 * since `ista` was restarted.
 */
export function useReachedNote(
  { session, lost }: Pick<Viewed, 'session' | 'lost'>,
  say: (note: string) => void,
): void {
  const known = useRef({ session, lost });
  useEffect(() => {
    const before = known.current;
    if (before.session !== undefined && session !== undefined && before.session !== session) {
      say('Connected again, but the playground was restarted. This is a fresh session.');
    } else if (before.lost && !lost) {
      say(CONNECTED_AGAIN);
    }
    known.current = { session: session ?? before.session, lost };
  });
}

/** The one message of the page, with what each of its actions does. */
export function useMessage(
  view: View,
  session: BaseSession,
  question: SourceQuestion | undefined,
): {
  readonly message: Message | undefined;
  readonly stayedBehind: number | undefined;
  readonly askReset: () => void;
} {
  const { now } = session;
  const [note, setNote] = usePageState<string | undefined>(noteKey, undefined);
  const [resetAsked, setResetAsked] = usePageState('reset-asked', false);
  const [stayed, setStayed] = usePageState<number | undefined>('stayed-behind', undefined);
  const offered = now.build?.offered?.number;
  const stayedBehind = offered !== undefined && offered === stayed ? offered : undefined;
  const strip = stripOf(now, { resetAsked, stayedBehind, note });
  const does = {
    reset: () => {
      setResetAsked(false);
      // A stop refused says only that nothing ran: the clean start is what Reset is.
      view.send({ kind: 'stop' }).finally(() => tell(session, { kind: 'tryAgain' }));
    },
    keep: () => setResetAsked(false),
    tryAgain: () => tell(session, { kind: 'tryAgain' }),
    copy: () => {
      copyText(strip?.copied ?? '');
    },
    takeBuild: () => tell(session, { kind: 'takeBuild' }),
    stay: () => setStayed(offered),
    dismiss: () => setNote(undefined),
    reach: () => view.retry(),
  };
  return {
    message: messageOf(strip, does, question, now.lost),
    stayedBehind,
    askReset: () => setResetAsked(true),
  };
}
