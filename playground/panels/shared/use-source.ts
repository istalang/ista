/**
 * A source file as the page shows it read only (docs/work/playground/design.md §2.1): its text
 * and spans, read through the session and again at each build, since a build is what changes a
 * file's lines under the marks drawn on them.
 */

import type { Commands } from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import type { BaseSession } from '../../view/base-session.ts';

/** The file `file` of the build in use; undefined while it is read, or where the page reads none. */
export function useSource(
  { read, viewed }: Pick<BaseSession, 'read' | 'viewed'>,
  file: string | undefined,
): Commands['source']['result'] | undefined {
  const build = viewed.build?.latest;
  const key = read === undefined || file === undefined ? undefined : `${build}:${file}`;
  return useAsked(key, async () =>
    read === undefined || file === undefined ? undefined : await read(file),
  );
}
