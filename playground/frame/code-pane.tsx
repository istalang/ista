/**
 * The code of a page that edits it (the canvas, Shell, StateBroken): a head naming the file and
 * saying how the code stands, the page's own editor, and the errors of the code listed under it.
 *
 * - **The editor is the page's, the run is the frame's:** the frame tells the source what the
 *   page looks at (`look`), and the source marks its own lines.
 * - **A library's file says so in the head,** with the package it is of: the line stood on is
 *   shown wherever it is, so the person has to be told the code is not theirs. A phone's width
 *   has room for the file's name alone.
 * - **An error is read without a pointer:** each is a row, its line first, leading to the line.
 */

import { counted } from '@istalang/ista/playground';
import { type ReactNode, useEffect } from 'react';
import { Button } from '../kit/blocks/button.tsx';
import { libraryOfFile } from '../kit/words/library-words.ts';
import type { BaseSession } from '../view/base-session.ts';
import { buildStanding, errorsOf } from '../view/build.ts';
import { useCodeLooked } from '../view/history/code-looked.ts';
import type { EditedSource } from './frame.tsx';

const NO_ERRORS = 'No errors';
/** While the first build is being made: what the code holds is not known yet. */
const CHECKING = 'Checking…';
const MOVED = 'Lines may have moved';
const READ_ONLY = 'read only';

export function CodePane({
  session,
  source,
}: {
  readonly session: BaseSession;
  readonly source: EditedSource;
}): ReactNode {
  const code = useCodeLooked(session);
  const errors = errorsOf(session.now.build);
  const noErrors = buildStanding(session.now.build).kind === 'compiling' ? CHECKING : NO_ERRORS;
  const { look, file, module, back } = source;
  const library = libraryOfFile(module?.(), session.now.build?.taken);
  useEffect(() => look?.(code));
  return (
    <>
      <div className="flex min-h-11 flex-none items-center gap-3 border-line border-b px-3.5 text-[13px]">
        {file === undefined ? null : (
          <span className="min-w-0 truncate font-medium font-mono text-ink">{file}</span>
        )}
        {library === undefined ? null : (
          <span className="whitespace-nowrap text-text small:hidden">{library}</span>
        )}
        {back === undefined ? null : (
          <>
            <span className="text-mute small:hidden">{READ_ONLY}</span>
            <Button onPress={back.press} tone="ghost">
              {back.title}
            </Button>
          </>
        )}
        <span className="min-w-0 flex-1" />
        {code.old ? <span className="whitespace-nowrap text-mute">{MOVED}</span> : null}
        <output className={`whitespace-nowrap ${errors.length === 0 ? 'text-mute' : 'text-err'}`}>
          {errors.length === 0 ? noErrors : counted(errors.length, 'error')}
        </output>
      </div>
      <div className="min-h-0 flex-1">{source.editor}</div>
      {errors.length === 0 ? null : (
        <ul
          aria-label="Errors in your code"
          className="m-0 max-h-[32%] flex-none list-none overflow-auto border-line2 border-t p-0 py-1"
        >
          {errors.map(({ message, at }) => (
            <li key={`${at?.path}:${at?.line}:${at?.column}:${message}`}>
              <button
                className="flex w-full cursor-pointer items-baseline gap-4 border-0 bg-transparent px-4 py-1.5 text-left text-[13.5px] text-ink hover:bg-hover disabled:cursor-default"
                disabled={at === undefined}
                onClick={() => at && session.openSource(at)}
                type="button"
              >
                <span className="w-14 flex-none whitespace-nowrap font-mono text-[12.5px] text-err">
                  {at === undefined ? 'Program' : `Line ${at.line}`}
                </span>
                <span className="min-w-0">{message}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
