/** The module the Source panel shows: the one of the file opened, as the build lists it. */

import type { BuildShown, Viewed } from '@istalang/ista/playground';
import { fileOf } from '../../kit/words/sites.ts';

/** The module whose file the page shows first: the one of the line gone to, else the build's first file. */
export function moduleShown(viewed: Viewed, build: BuildShown | undefined): string | undefined {
  const gone = viewed.source?.module;
  return gone !== undefined && fileOf(gone, build) !== undefined ? gone : build?.files?.[0]?.module;
}
