/**
 * The module the Source panel shows: the one of the file opened, as the build lists it.
 *
 * Before any line was gone to, it is the file the program starts in, its `main`'s: a project's
 * first file by name is often one this program never runs.
 */

import type { Viewed } from '@istalang/ista/playground';
import { filesNamed } from '../../kit/words/sites.ts';

/** The module whose file the page shows: `gone`, of the line gone to, else of `main`, else the build's first. */
export function moduleShown(viewed: Viewed, gone: string | undefined): string | undefined {
  const files = filesNamed(viewed);
  const build = viewed.build?.taken;
  // The interface says each start's module; a `main` it lists none of has no file to open at.
  const starts = build?.interface.starts.find(({ key }) => key === build.main)?.module;
  return (
    [gone, starts].find((module) => files.some((file) => file.module === module)) ??
    files[0]?.module
  );
}
