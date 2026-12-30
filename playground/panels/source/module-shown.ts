/**
 * The module the Source panel shows: the one of the file opened, as the build lists it.
 *
 * Before any line was gone to, it is the file the program starts in, its `main`'s: a project's
 * first file by name is often one this program never runs.
 */

import type { BuildShown, Viewed } from '@istalang/ista/playground';
import { fileOf } from '../../kit/words/sites.ts';

const fromName = /\.[^./]*\(.*$/su;

/** The module of the function a start key names: the key up to its function's name. */
const moduleOfKey = (key: string): string => key.replace(fromName, '');

/** The module whose file the page shows first: the one of the line gone to, else of `main`, else the build's first. */
export function moduleShown(viewed: Viewed, build: BuildShown | undefined): string | undefined {
  const isFile = (module: string | undefined): module is string =>
    module !== undefined && fileOf(module, build) !== undefined;
  const gone = viewed.source?.module;
  if (isFile(gone)) {
    return gone;
  }
  const starts = build?.main === undefined ? undefined : moduleOfKey(build.main);
  return isFile(starts) ? starts : build?.files?.[0]?.module;
}
