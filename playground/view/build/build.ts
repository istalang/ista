/**
 * How the build stands (docs/arch/playground.md, Builds), read once for the header's badge,
 * the strip and the debugger's line: each says it in its own place, none decides it again.
 *
 * One state at a time: nothing built yet (compiling, or no build of the code has worked and no
 * earlier one stands in), else the build in use: another being made, which whatever else stood of
 * it gives way to, or how the texts stand against it (the session's `texts`): ahead of it, ahead
 * with the last attempt at them failed, or its own.
 */

import type { EventOf } from '@istalang/ista/playground';

type Build = EventOf<'build'>;

/** The errors in the code as it stands. */
export const errorsOf = (build: Build | undefined): Build['diagnostics'] =>
  (build?.diagnostics ?? []).filter(({ severity }) => severity === 'error');

/** How many errors the code of each file has, by the path the build names it. */
export function errorsByFile(build: Build | undefined): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const { at } of errorsOf(build)) {
    if (at !== undefined) {
      counts.set(at.path, (counts.get(at.path) ?? 0) + 1);
    }
  }
  return counts;
}

export type BuildStanding =
  | { readonly kind: 'compiling'; readonly number: number }
  /** No build to use: none of the code has worked yet. */
  | { readonly kind: 'broken'; readonly errors: number }
  /** The build in use, while one of newer texts is being made. */
  | { readonly kind: 'making'; readonly using: number; readonly number: number }
  /** The code differs from the build in use, and no build of it was tried. */
  | { readonly kind: 'ahead'; readonly using: number }
  /** The code differs from the build in use, and the last attempt at it failed. */
  | { readonly kind: 'failed'; readonly using: number; readonly errors: number }
  | { readonly kind: 'current'; readonly using: number };

export function buildStanding(build: Build | undefined): BuildStanding {
  const errors = errorsOf(build).length;
  const using = build?.taken?.number;
  if (build === undefined || using === undefined) {
    return build === undefined || build.making || build.latest === 0
      ? { kind: 'compiling', number: (build?.latest ?? 0) + 1 }
      : { kind: 'broken', errors };
  }
  if (build.making) {
    return { kind: 'making', using, number: build.latest + 1 };
  }
  return standings[build.texts](using, errors);
}

/** What is said of no build that worked, wherever one is missed. */
export const NO_BUILD_WORKED = 'No build has worked yet';

/**
 * What is said in place of what a build would give, while there is none to use: the first being
 * made, or none that worked. None once there is one.
 */
export function noBuildWords(build: Build | undefined): string | undefined {
  const { kind } = buildStanding(build);
  if (kind === 'compiling') {
    return 'Waiting for the first build';
  }
  return kind === 'broken' ? NO_BUILD_WORKED : undefined;
}

const standings: Readonly<
  Record<Build['texts'], (using: number, errors: number) => BuildStanding>
> = {
  built: (using) => ({ kind: 'current', using }),
  ahead: (using) => ({ kind: 'ahead', using }),
  failed: (using, errors) => ({ kind: 'failed', using, errors }),
};
