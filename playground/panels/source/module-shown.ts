/**
 * The module the Source panel shows: the one of the file opened, as the build lists it.
 *
 * Before any line was gone to, it is the file the program starts in, its `main`'s: a project's
 * first file by name is often one this program never runs.
 */

import type { BuildShown, Viewed } from '@istalang/ista/playground';
import { fileOf } from '../../kit/words/sites.ts';

/** The module whose file the page shows first: the one of the line gone to, else of `main`, else the build's first. */
export function moduleShown(viewed: Viewed, build: BuildShown | undefined): string | undefined {
  const isFile = (module: string | undefined): module is string =>
    module !== undefined && fileOf(module, build) !== undefined;
  const gone = viewed.source?.module;
  if (isFile(gone)) {
    return gone;
  }
  // The interface says each start's module; a `main` it lists none of has no file to open at.
  const starts = build?.interface.starts.find(({ key }) => key === build.main)?.module;
  return isFile(starts) ? starts : build?.files?.[0]?.module;
}
