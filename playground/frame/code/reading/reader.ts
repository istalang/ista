/**
 * What a page that reads a project's files holds of its code (`ista dev`): the tabs open, at first
 * the file the program begins in, and the line last gone to, which its reader brings into sight
 * (read-file.tsx). It follows what the page looks at as the page's editor does
 * (../code-followed.ts).
 */

import { type Stored, stored, type View, type Viewed } from '@istalang/ista/playground';
import { useEffect, useRef, useState } from 'react';
import { usePlayground } from '../../../kit/session/use-playground.ts';
import { codeFollowed } from '../code-followed.ts';
import type { CodeLooked } from '../code-looked.ts';
import { type OpenFiles, openFiles } from '../open-files.ts';

/** A line gone to; another one, the same line again too, is another object. */
export interface GoneTo {
  readonly file: string;
  readonly line: number;
}

/** What a page reading a project's files holds of its code. */
export interface Reader {
  readonly open: OpenFiles;
  readonly gone: Stored<GoneTo | undefined>;
  readonly look: (code: CodeLooked) => void;
}

function readerOf(view: Pick<View, 'get'>): Reader {
  const open = openFiles();
  const gone = stored<GoneTo | undefined>(undefined);
  const look = codeFollowed(view, open, {
    goTo: (file, { line }) => {
      open.look(file);
      gone.set({ file, line });
    },
    isTypedIn: () => false,
  });
  return { open, gone, look };
}

/** The file the program begins in, its `main`'s; the build's first where it says none. */
function programFile({ build }: Pick<Viewed, 'build'>): string | undefined {
  const files = build?.taken?.files ?? [];
  const main = build?.taken?.interface.starts.find(({ key }) => key === build.taken?.main)?.module;
  return (files.find(({ module }) => module === main) ?? files[0])?.path;
}

/** The reader of the page over `view`, for the page's life. */
export function useReader(view: View): Reader {
  const [reader] = useState(() => readerOf(view));
  const { open } = reader;
  const first = programFile(usePlayground(view));
  const isBegun = useRef(false);
  useEffect(() => {
    if (first !== undefined && !isBegun.current) {
      isBegun.current = true;
      open.look(first);
      open.keep(first);
    }
  }, [first, open]);
  return reader;
}
