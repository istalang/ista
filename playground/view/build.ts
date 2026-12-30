/**
 * How the build stands (docs/arch/playground.md, Builds), read once for the header's badge,
 * the strip and the debugger's line: each says it in its own place, none decides it again.
 *
 * One state at a time: nothing built yet (compiling, or the code has errors and no earlier build
 * stands in), else the build in use: a newer one being made, which whatever else stood of it gives
 * way to, behind the code, with a newer one offered, or current.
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
  /** No build to use: the code has errors, and none was made before. */
  | { readonly kind: 'broken'; readonly errors: number }
  /** The build in use, while one of newer texts is being made. */
  | { readonly kind: 'making'; readonly using: number; readonly number: number }
  /** The build in use is older than the code, which has errors. */
  | { readonly kind: 'behind'; readonly using: number; readonly errors: number }
  /** A newer build is ready, and the person has not taken it. */
  | { readonly kind: 'offered'; readonly using: number; readonly offered: number }
  | { readonly kind: 'current'; readonly using: number };

export function buildStanding(build: Build | undefined): BuildStanding {
  const errors = errorsOf(build).length;
  const using = build?.taken?.number;
  if (build === undefined || using === undefined) {
    return errors === 0
      ? { kind: 'compiling', number: (build?.latest ?? 0) + 1 }
      : { kind: 'broken', errors };
  }
  if (build.making) {
    return { kind: 'making', using, number: build.latest + 1 };
  }
  if (build.stale) {
    return { kind: 'behind', using, errors };
  }
  return build.offered === undefined
    ? { kind: 'current', using }
    : { kind: 'offered', using, offered: build.offered.number };
}

/** The first build being made, or the next, as it is said while there is none to use. */
export const compilingWords = (number: number): string => `Compiling build ${number}`;

export const NO_BUILD = 'No build yet';
