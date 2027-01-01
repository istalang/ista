/**
 * Which code a person asked to see, by its path (docs/arch/playground.md, Stepping): the one
 * answer both to what a step stands on and to what the timeline draws. A page says it with each
 * step it asks for, and reads it by the same rule the session does.
 *
 * - **A path is shown or hidden with everything under it,** and the nearest path said so decides:
 *   a library shown but for two modules of it is one path shown and two hidden beneath it. What no
 *   path said anything of is hidden, so a module a later build brings in is, until asked for.
 * - **One form for one choice:** a path is never said to be what the one above it already makes
 *   it, and each list is in order, so two choices that show the same are equal as written.
 * - **Whose the code is plays no part.** The person's own code is a path as any other, only the
 *   one shown at first; the std and a linked package's are hidden by not being asked for.
 * - What no path names (an unsaved buffer's address) is asked as the package's own root, which it
 *   imports as (code-owner.ts).
 *
 * Rejected: a switch for libraries beside a list of hidden paths, which is two rules for one
 * question, and a list of the modules shown, which a new module of a path shown is not in.
 */

import { modulePath } from '../../../definition/keys/spelled-names.ts';
import { packageRoot } from '../../../foundation/language/names/path-segments.ts';
import { compareOrdered } from '../../../foundation/language/values/order.ts';

/** The paths said to be shown and those said to be hidden, each with everything under it. */
export interface PathsShown {
  readonly shown: readonly string[];
  readonly hidden: readonly string[];
}

/** What is shown at first: the program's own code, and nothing else. */
export const ownCodeShown: PathsShown = { shown: [packageRoot], hidden: [] };

/** Every path there is, shown: the root of them all is. */
export const everyPathShown: PathsShown = { shown: [''], hidden: [] };

/**
 * Whether `path` is `above` or lies under it: a module of it, or of a package nested in it, whose
 * mount is joined to its parent's with `:` (foundation/language/names/package-paths.ts).
 */
export const isUnderPath = (path: string, above: string): boolean =>
  path === above || path.startsWith(`${above}/`) || path.startsWith(`${above}:/`);

/** `path` as it is asked: a module's path, or the package's own root for what has none. */
const asked = (path: string): string => (path.startsWith('/') ? path : packageRoot);

/** The longest of `paths` that `path` is or lies under; none where none is. */
const nearest = (paths: readonly string[], path: string): string | undefined =>
  paths
    .filter((each) => isUnderPath(path, each))
    .reduce<string | undefined>(
      (longest, each) => (longest === undefined || each.length > longest.length ? each : longest),
      undefined,
    );

/** Whether the module at `path` is shown by `paths` (the banner). */
export function isPathShown({ shown, hidden }: PathsShown, path: string): boolean {
  const module = asked(path);
  const [by, not] = [nearest(shown, module), nearest(hidden, module)];
  return by !== undefined && (not === undefined || by.length > not.length);
}

/** Whether the function named by the key `called` is shown: its module is. */
export const isFunctionShown = (paths: PathsShown, called: string): boolean =>
  isPathShown(paths, modulePath(called));

/** `paths` with `path` and everything under it shown, or hidden: in its one form (the banner). */
export function withPath(paths: PathsShown, path: string, isShown: boolean): PathsShown {
  const apart = (each: string) => !isUnderPath(each, path);
  const others = { shown: paths.shown.filter(apart), hidden: paths.hidden.filter(apart) };
  // Said only where what is above it does not make it so already.
  if (isPathShown(others, path) === isShown) {
    return others;
  }
  const said = isShown ? 'shown' : 'hidden';
  return { ...others, [said]: [...others[said], path].sort(compareOrdered) };
}

const isPaths = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((each) => typeof each === 'string');

/** Whether `value` is a choice of paths, as one kept outside the page is read back. */
export const isPathsShown = (value: unknown): value is PathsShown =>
  typeof value === 'object' &&
  value !== null &&
  'shown' in value &&
  'hidden' in value &&
  isPaths(value.shown) &&
  isPaths(value.hidden);
