/**
 * The one message under the header (the canvas, Messages): what the person must know or decide
 * before anything else, with what can be done about it. One at a time, the most pressing first.
 *
 * A pure reading of the view and of what the page itself holds (a reset asked for, a note of
 * what a press did); the frame draws it and does its actions.
 */

import { countedInWords, type SessionLost, type Viewed } from '@istalang/ista/playground';
import type { ButtonTone } from '../../kit/blocks/buttons/button.tsx';
import { buildStanding } from '../../view/build/build.ts';

import { startRefusal } from '../start-refusal.ts';

export type StripDo = 'reset' | 'keep' | 'tryAgain' | 'copy' | 'dismiss' | 'reach' | 'load';

export interface StripShown {
  readonly tone: 'plain' | 'fail' | 'you' | 'wait';
  readonly words: string;
  readonly actions: readonly {
    readonly title: string;
    readonly tone: ButtonTone;
    readonly does: StripDo;
  }[];
  /** Set on what a press did, which asks for nothing: drawn over the page, moving none of it. */
  readonly isNote?: true;
  /** What `copy` copies. */
  readonly copied?: string;
}

/** What the page itself holds that the strip says. */
export interface StripOwn {
  readonly resetAsked: boolean;
  readonly note: string | undefined;
}

/** What refuses every start, said with why: Run, which cannot be pressed, says only that. */
function refusedStrip(viewed: Viewed): StripShown | undefined {
  const refusal = startRefusal(viewed);
  if (refusal === undefined) {
    return undefined;
  }
  // Only stand-ins may start at another try, and only they said an error to copy.
  const actions: StripShown['actions'] =
    refusal.kind === 'standIns'
      ? [
          { title: 'Try again', tone: 'plain', does: 'tryAgain' },
          { title: 'Copy the error', tone: 'ghost', does: 'copy' },
        ]
      : [];
  return {
    tone: 'fail',
    words: refusal.why,
    actions,
    ...(refusal.error === undefined ? {} : { copied: refusal.error }),
  };
}

function buildStrip({ build }: Viewed): StripShown | undefined {
  const standing = buildStanding(build);
  return standing.kind === 'failed'
    ? {
        tone: 'fail',
        words: `The code has ${countedInWords(standing.errors, 'error')}. You are still using build ${standing.using}, which does not include your last edits.`,
        actions: [],
      }
    : undefined;
}

/** What the frame notes once a lost session is reached again, the same session as before. */
export const CONNECTED_AGAIN = 'Connected again.';

const lostStrips: Readonly<Record<SessionLost, StripShown>> = {
  unreachable: {
    tone: 'fail',
    words:
      'Lost the connection to ista on this computer. Trying again. Nothing can be answered, started or moved until it is back.',
    actions: [{ title: 'Try now', tone: 'plain', does: 'reach' }],
  },
  otherVersion: {
    tone: 'fail',
    words:
      'This page is of another version than ista on this computer. Load the page again to go on.',
    actions: [{ title: 'Load the page again', tone: 'plain', does: 'load' }],
  },
};

export function stripOf(viewed: Viewed, { resetAsked, note }: StripOwn): StripShown | undefined {
  // Nothing else can be done about anything while the session is out of reach.
  if (viewed.lost !== undefined) {
    return lostStrips[viewed.lost];
  }
  if (resetAsked) {
    return {
      tone: 'you',
      words:
        'Reset stops the program and empties every panel. The clock goes back to the real time.',
      actions: [
        { title: 'Reset everything', tone: 'you', does: 'reset' },
        { title: 'Keep it', tone: 'plain', does: 'keep' },
      ],
    };
  }
  return (
    refusedStrip(viewed) ??
    buildStrip(viewed) ??
    (note === undefined
      ? undefined
      : {
          tone: 'plain',
          isNote: true,
          words: note,
          actions: [{ title: 'Dismiss', tone: 'ghost', does: 'dismiss' }],
        })
  );
}
