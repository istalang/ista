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

/** The page-state key of what a press did, said in a note over the page. */
const noteKey = 'note';

/**
 * What a press did, and where the page was as it was said. A note of one thing that may change
 * with no step of the run (a file that was not saved) names it, and stands only while that does.
 */
interface Note {
  readonly words: string;
  readonly at: string;
  readonly of?: string;
}

/** Where the page is: a note is of one place of one run of one program, and gone with the next. */
const whereOf = ({ session, run, build, position }: Viewed): string =>
  JSON.stringify([session, run?.run, build?.taken?.number, position]);

/**
 * Says a note of the page as it stands then, which a step may have moved since it was drawn; `of`
 * names what it is about, where it is gone once that stands no more (`useMessage`, `useUnsay`).
 */
export function useSay(view: View): (words: string, of?: string) => void {
  const [, setNote] = usePageState<Note | undefined>(noteKey, undefined);
  return (words, of) =>
    setNote({ words, at: whereOf(view.get()), ...(of !== undefined && { of }) });
}

/** Takes back the note about `of`, where that is the one said: what it said is so no longer. */
export function useUnsay(): (of: string) => void {
  const [, setNote] = usePageState<Note | undefined>(noteKey, undefined);
  return (of) => setNote((held) => (held?.of === of ? undefined : held));
}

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
    } else if (before.lost !== undefined && lost === undefined) {
      say(CONNECTED_AGAIN);
    }
    known.current = { session: session ?? before.session, lost };
  });
}

/**
 * The one message of the page, with what each of its actions does; `stands` says whether what a
 * note names itself about still does.
 */
export function useMessage(
  view: View,
  session: BaseSession,
  question: SourceQuestion | undefined,
  stands: (of: string) => boolean,
): {
  readonly message: Message | undefined;
  readonly askReset: () => void;
} {
  const { now } = session;
  const [noted, setNote] = usePageState<Note | undefined>(noteKey, undefined);
  const isStanding = noted?.at === whereOf(now) && (noted.of === undefined || stands(noted.of));
  const note = isStanding ? noted?.words : undefined;
  const [resetAsked, setResetAsked] = usePageState('reset-asked', false);
  const strip = stripOf(now, { resetAsked, note });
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
    dismiss: () => setNote(undefined),
    reach: () => view.retry(),
    load: () => globalThis.location.reload(),
  };
  return {
    message: messageOf(strip, does, question, now.lost !== undefined),
    askReset: () => setResetAsked(true),
  };
}
