/**
 * How the build stands, as the header's badge says it: which build is in use, and whether the code
 * went on from it.
 */

import type { Viewed } from '@istalang/ista/playground';
import { type BuildStanding, buildStanding, NO_BUILD_WORKED } from '../../view/build/build.ts';

/** The first build being made, or the next, as it is said while there is none to use. */
const compilingWords = (number: number): string => `Compiling build ${number}`;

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
  broken: () => ({ words: NO_BUILD_WORKED, tone: 'fail' }),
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
