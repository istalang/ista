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
 * The file `file` as `build` tells the builds to stand (the last one's number and how the texts
 * stand against the one in use, which is whose reading is shown); undefined while it is first
 * read. Read again at another standing, what it was stands until then: its reader is not left with nothing to look at.
 */
export function useSource(
  read: ReadSource,
  file: string | undefined,
  build: string | undefined,
): Shown | undefined {
  const held = useRef<{ readonly file: string; readonly source: Shown } | undefined>(undefined);
  const source = useAsked(
    file === undefined ? undefined : { key: `${build}:${file}`, ask: () => read(file) },
  );
  if (file !== undefined && source !== undefined) {
    held.current = { file, source };
  }
  return source ?? (held.current?.file === file ? held.current?.source : undefined);
}
