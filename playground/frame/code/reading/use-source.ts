/**
 * A source file as the page shows it read only (docs/arch/playground.md, Builds): its text
 * and spans, read through the session and again at each build, since a build is what changes a
 * file's lines under the marks drawn on them.
 */

import type { Commands } from '@istalang/ista/playground';
import { useRef } from 'react';
import { useAsked } from '../../../kit/session/use-asked.ts';

type Shown = Commands['source']['result'];

/** Reads a source file's text and its highlighted spans: the `source` command. */
export type ReadSource = (file: string) => Promise<Shown>;

/**
 * The file `file` of the build numbered `build`; undefined while it is first read. Read again at
 * another build, what it was stands until then: its reader is not left with nothing to look at.
 */
export function useSource(
  read: ReadSource,
  file: string | undefined,
  build: number | undefined,
): Shown | undefined {
  const held = useRef<{ readonly file: string; readonly source: Shown } | undefined>(undefined);
  const source = useAsked(file === undefined ? undefined : `${build}:${file}`, async () =>
    file === undefined ? undefined : await read(file),
  );
  if (file !== undefined && source !== undefined) {
    held.current = { file, source };
  }
  return source ?? (held.current?.file === file ? held.current?.source : undefined);
}
