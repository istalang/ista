/**
 * A source file as the page shows it read only (docs/arch/playground.md, Builds): its text
 * and spans, read through the session and again at each build, since a build is what changes a
 * file's lines under the marks drawn on them.
 */

import type { Commands } from '@istalang/ista/playground';
import { useAsked } from '../../../kit/session/use-asked.ts';

/** Reads a source file's text and its highlighted spans: the `source` command. */
export type ReadSource = (file: string) => Promise<Commands['source']['result']>;

/** The file `file` of the build numbered `build`; undefined while it is read. */
export function useSource(
  read: ReadSource,
  file: string | undefined,
  build: number | undefined,
): Commands['source']['result'] | undefined {
  return useAsked(file === undefined ? undefined : `${build}:${file}`, async () =>
    file === undefined ? undefined : await read(file),
  );
}
