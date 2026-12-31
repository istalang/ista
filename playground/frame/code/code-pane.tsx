/**
 * The page's code (playground/README.md, Page rules): the files open as tabs, how the code
 * stands beside them, the one shown in the page's editor, and the errors of the code listed
 * under it. Either shell's.
 *
 * - **Where a file lies, and whose it is, is said over it** wherever that says more than its tab:
 *   its folders, and the package of a library's, read only. The line stood on is shown wherever
 *   it is, so the person has to be told the code is not theirs.
 * - **An error is read without a pointer:** each is a row, its file and line first, leading there.
 */

import { counted, type Stored } from '@istalang/ista/playground';
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';
import { libraryOfFile } from '../../kit/words/library-words.ts';
import { fileName, isBuilt, lineWords, moduleShown } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { buildStanding, errorsByFile, errorsOf } from '../../view/build/build.ts';
import { type MainOpen, type OpenPanel, tabInFront } from '../places/main/main-open.ts';
import type { CodeLooked } from './code-looked.ts';
import { MainTabs } from './tabs.tsx';

const NO_ERRORS = 'No errors';
/** While the first build is being made: what the code holds is not known yet. */
const CHECKING = 'Checking…';
const MOVED = 'Lines may have moved';
const READ_ONLY = 'read only';
const NO_FILE = 'No file is open';
const CHOOSE = 'Choose one among the files.';

/**
 * What is said where no error is listed. The errors are a build's, so of code that went on from
 * the build in use, none listed says nothing.
 */
function noErrorWords(build: BaseSession['build']): string | undefined {
  if (buildStanding(build).kind === 'compiling') {
    return CHECKING;
  }
  return isBuilt(build) ? NO_ERRORS : undefined;
}

/** The files a page edited and did not save, as they change. */
export type UnsavedFiles = Stored<ReadonlySet<string>>;

/** A page's code, however its files are held. */
export interface EditedCode {
  /** The editor, showing the file `open` shows. */
  readonly editor: ReactNode;
  readonly open: MainOpen;
  /** Whether the page edits `file`; what it does not is read only. */
  readonly isEdited: (file: string) => boolean;
  readonly unsaved: UnsavedFiles;
  /** Saves `file` as its shell saves; why it was not saved, where it was not. */
  readonly save: (file: string) => Promise<string | undefined>;
  /** Shows the code as the page looks at it: the run's marks, the line stood on. */
  readonly look: (code: CodeLooked) => void;
}

/** Where the file shown lies and whose it is; nothing where its tab says it all. */
function Whereabouts({
  file,
  library,
  isReadOnly,
}: {
  readonly file: string;
  readonly library: string | undefined;
  readonly isReadOnly: boolean;
}): ReactNode {
  const isNested = file.includes('/');
  return isNested || library !== undefined || isReadOnly ? (
    <div className="flex min-h-7 flex-none items-center gap-3 whitespace-nowrap px-3.5 text-[12.5px] text-mute">
      <span className="min-w-0 truncate font-mono" data-path="">
        {isNested && library === undefined ? file.split('/').join(' › ') : fileName(file)}
      </span>
      {library === undefined ? null : <span className="text-text">{library}</span>}
      {isReadOnly ? <span>{READ_ONLY}</span> : null}
    </div>
  ) : null;
}

export function CodePane({
  session,
  page: { editor, open, isEdited, unsaved, look },
  code,
  panels,
}: {
  readonly session: BaseSession;
  readonly page: EditedCode;
  readonly code: CodeLooked;
  /**
   * How a panel open in the main area is drawn: its tab among the files', and the panel itself
   * where its tab is in front.
   * The code under a panel stays mounted: an editor is not made anew at each look.
   */
  readonly panels: {
    readonly tab: (tab: OpenPanel, isShown: boolean) => ReactNode;
    readonly drawn: (tab: OpenPanel) => ReactNode;
  };
}): ReactNode {
  const { build } = session;
  const tabs = useSyncExternalStore(open.subscribe, open.get);
  const unsavedNow = useSyncExternalStore(unsaved.subscribe, unsaved.get);
  const { shown } = tabs;
  const front = tabInFront(tabs);
  const isUnderPanel = front?.kind === 'panel';
  const errors = errorsOf(build);
  const codeErrors = errors.length > 0 ? counted(errors.length, 'error') : noErrorWords(build);
  // What is said of the code is the code view's: a panel in front says its own.
  const errorWords = isUnderPanel ? undefined : codeErrors;
  const module = moduleShown(shown, session.now);
  useEffect(() => look(code));
  return (
    <>
      <div className="flex min-h-9 flex-none items-center border-line border-b bg-pane text-[13px]">
        <MainTabs
          changed={build?.changed ?? []}
          unsaved={unsavedNow}
          errors={errorsByFile(build)}
          open={open}
          panelTab={panels.tab}
        />
        {code.old && !isUnderPanel ? (
          <span className="whitespace-nowrap px-2 text-mute small:hidden">{MOVED}</span>
        ) : null}
        <output
          className={`whitespace-nowrap px-3 ${errors.length === 0 ? 'text-mute' : 'text-err'}`}
        >
          {errorWords}
        </output>
      </div>
      {front?.kind === 'panel' ? panels.drawn(front) : null}
      <div className={`flex min-h-0 flex-1 flex-col ${isUnderPanel ? 'hidden' : ''}`}>
        {shown === undefined ? null : (
          <Whereabouts
            file={shown}
            isReadOnly={!isEdited(shown)}
            library={libraryOfFile(module, build)}
          />
        )}
        <div className={`min-h-0 flex-1 ${shown === undefined ? 'hidden' : ''}`}>{editor}</div>
        {shown === undefined ? (
          <div className="grid min-h-0 flex-1 place-content-center gap-1 text-center text-mute">
            <span className="text-text">{NO_FILE}</span>
            <span className="text-[13px]">{CHOOSE}</span>
          </div>
        ) : null}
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
                  <span className="flex-none whitespace-nowrap font-mono text-[12.5px] text-err">
                    {at === undefined ? 'Program' : lineWords(at.path, at.line)}
                  </span>
                  <span className="min-w-0">{message}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
