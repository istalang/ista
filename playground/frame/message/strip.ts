/**
 * The one message under the header (the canvas, Messages): what the person must know or decide
 * before anything else, with what can be done about it. One at a time, the most pressing first.
 *
 * A pure reading of the view and of what the page itself holds (a reset asked for, a note of
 * what a press did); the frame draws it and does its actions.
 */

import { countedInWords, type SessionLost, type Viewed } from '@istalang/ista/playground';
import type { ButtonTone } from '../../kit/blocks/button.tsx';
import { type BuildStanding, buildStanding } from '../../view/build/build.ts';

import { startRefusal } from '../../view/start-refusal.ts';

/** The first build being made, or the next, as it is said while there is none to use. */
const compilingWords = (number: number): string => `Compiling build ${number}`;

const NO_BUILD = 'No build yet';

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

function refusedStrip(viewed: Viewed): StripShown | undefined {
  const refusal = startRefusal(viewed);
  if (refusal?.kind !== 'standIns') {
    return undefined;
  }
  return {
    tone: 'fail',
    words: refusal.why,
    actions: [
      { title: 'Try again', tone: 'plain', does: 'tryAgain' },
      { title: 'Copy the error', tone: 'ghost', does: 'copy' },
    ],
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

/** The code went on from the build in use, whether or not a build of it was tried. */
const behind = ({ using }: { readonly using: number }): BuildBadge => ({
  words: `Build ${using}, behind your code`,
  tone: 'held',
});

const badges: {
  readonly [Kind in BuildStanding['kind']]: (
    standing: BuildStanding & { kind: Kind },
  ) => BuildBadge;
} = {
  compiling: ({ number }) => ({ words: compilingWords(number), tone: 'wait' }),
  broken: () => ({ words: NO_BUILD, tone: 'fail' }),
  making: ({ using, number }) => ({
    words: `Build ${using}, ${compilingWords(number).toLowerCase()}`,
    tone: 'wait',
  }),
  ahead: behind,
  failed: behind,
  current: ({ using }) => ({ words: `Build ${using}, up to date`, tone: 'done' }),
};

interface BuildBadge {
  readonly words: string;
  readonly tone: 'wait' | 'fail' | 'held' | 'done';
}

/** How the build stands, as the header's badge says it. */
export function buildWords({ build }: Viewed): BuildBadge {
  const standing = buildStanding(build);
  return (badges[standing.kind] as (standing: BuildStanding) => BuildBadge)(standing);
}
