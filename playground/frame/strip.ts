/**
 * The one message under the header (the canvas, Messages): what the person must know or decide
 * before anything else, with what can be done about it. One at a time, the most pressing first.
 *
 * A pure reading of the view and of what the page itself holds (a reset asked for, a build the
 * person chose to stay on, a note of what a press did); the frame draws it and does its actions.
 */

import type { Viewed } from '@istalang/ista/playground';
import type { ButtonTone } from '../kit/blocks/button.tsx';

export type StripDo = 'reset' | 'keep' | 'tryAgain' | 'copy' | 'takeBuild' | 'stay' | 'dismiss';

export interface StripShown {
  readonly tone: 'plain' | 'err' | 'you' | 'ice';
  readonly words: string;
  readonly actions: readonly {
    readonly title: string;
    readonly tone: ButtonTone;
    readonly does: StripDo;
  }[];
  /** What `copy` copies. */
  readonly copied?: string;
}

/** What the page itself holds that the strip says. */
export interface StripOwn {
  readonly resetAsked: boolean;
  /** The offered build the person chose to stay behind. */
  readonly stayedBehind: number | undefined;
  readonly note: string | undefined;
}

function refusedStrip({ run }: Viewed): StripShown | undefined {
  const refusals = run?.refused?.refusals ?? [];
  if (refusals.length === 0) {
    return undefined;
  }
  const error = refusals.join(' ');
  return {
    tone: 'err',
    words: `${error} Nothing was started.`,
    actions: [
      { title: 'Try again', tone: 'plain', does: 'tryAgain' },
      { title: 'Copy the error', tone: 'ghost', does: 'copy' },
    ],
    copied: error,
  };
}

function buildStrip({ build }: Viewed, stayedBehind: number | undefined): StripShown | undefined {
  const using = build?.taken?.number;
  if (build === undefined || using === undefined) {
    return undefined;
  }
  if (build.stale) {
    const errors = build.diagnostics.filter(({ severity }) => severity === 'error').length;
    return {
      tone: 'err',
      words: `The code has ${errors === 1 ? 'one error' : `${errors} errors`}. You are still using build ${using}, which does not include your last edits.`,
      actions: [],
    };
  }
  const offered = build.offered?.number;
  return offered === undefined || offered === stayedBehind
    ? undefined
    : {
        tone: 'ice',
        words: `Build ${offered} is ready. Switching starts clean: what is running ends, and the clock and every panel start over.`,
        actions: [
          { title: `Switch to build ${offered}`, tone: 'primary', does: 'takeBuild' },
          { title: `Stay on build ${using}`, tone: 'plain', does: 'stay' },
        ],
      };
}

export function stripOf(
  viewed: Viewed,
  { resetAsked, stayedBehind, note }: StripOwn,
): StripShown | undefined {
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
    buildStrip(viewed, stayedBehind) ??
    (note === undefined
      ? undefined
      : {
          tone: 'plain',
          words: note,
          actions: [{ title: 'Dismiss', tone: 'ghost', does: 'dismiss' }],
        })
  );
}

/** How the build stands, as the header's badge says it. */
export function buildWords({ build }: Viewed): {
  readonly words: string;
  readonly tone: 'wait' | 'fail' | 'held' | 'done';
} {
  const using = build?.taken?.number;
  if (build === undefined || using === undefined) {
    const failed = build?.diagnostics.some(({ severity }) => severity === 'error') === true;
    return failed
      ? { words: 'No build yet', tone: 'fail' }
      : { words: `Compiling build ${(build?.latest ?? 0) + 1}`, tone: 'wait' };
  }
  if (build.stale) {
    return { words: `Build ${using}, behind your code`, tone: 'held' };
  }
  return build.offered === undefined
    ? { words: `Build ${using}, up to date`, tone: 'done' }
    : { words: `Build ${using}, build ${build.offered.number} is ready`, tone: 'held' };
}
