/**
 * The files open over the code, as tabs (open-files.ts): the one shown marked, one only looked
 * at in italics. A press shows a tab, a second keeps it, the middle button or its cross closes it.
 */

import { type ReactNode, useEffect, useRef } from 'react';
import { fileName } from '../../kit/words/sites.ts';
import type { OpenFile, OpenFiles } from './open-files.ts';

const LABEL = 'Open files';

function FileTab({
  tab: { file, isPreview },
  isShown,
  hasErrors,
  open,
}: {
  readonly tab: OpenFile;
  readonly isShown: boolean;
  readonly hasErrors: boolean;
  readonly open: OpenFiles;
}): ReactNode {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isShown) {
      place.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [isShown]);
  const name = fileName(file);
  const tone = isShown ? 'text-ink' : 'text-mute';
  return (
    <div
      className={`group flex flex-none items-center border-line border-r pr-1 ${isShown ? 'bg-code shadow-[inset_0_2px_0_var(--color-ice)]' : 'bg-pane hover:bg-hover'}`}
      ref={place}
    >
      <button
        aria-pressed={isShown}
        className={`min-h-9 cursor-pointer whitespace-nowrap border-0 bg-transparent pr-1.5 pl-3 font-mono text-[12.5px] small:min-h-11 ${isPreview ? 'italic' : ''} ${hasErrors ? 'text-err' : tone}`}
        data-preview={isPreview}
        onAuxClick={({ button }) => {
          if (button === 1) {
            open.close(file);
          }
        }}
        onClick={() => open.look(file)}
        onDoubleClick={() => open.keep(file)}
        title={file}
        type="button"
      >
        {name}
      </button>
      <button
        aria-label={`Close ${name}`}
        className={`grid size-5 cursor-pointer place-items-center rounded border-0 bg-transparent text-mute hover:bg-line hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 small:size-9 small:opacity-100 ${isShown ? '' : 'opacity-0'}`}
        onClick={() => open.close(file)}
        type="button"
      >
        <svg
          aria-hidden="true"
          fill="none"
          height="10"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.5"
          viewBox="0 0 10 10"
          width="10"
        >
          <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
        </svg>
      </button>
    </div>
  );
}

export function FileTabs({
  open,
  tabs,
  shown,
  errors,
}: {
  readonly open: OpenFiles;
  readonly tabs: readonly OpenFile[];
  readonly shown: string | undefined;
  /** How many errors the code of each file has. */
  readonly errors: ReadonlyMap<string, number>;
}): ReactNode {
  return (
    <nav
      aria-label={LABEL}
      className="flex min-w-0 flex-1 self-stretch overflow-x-auto [scrollbar-width:none]"
    >
      {tabs.map((tab) => (
        <FileTab
          hasErrors={errors.has(tab.file)}
          isShown={tab.file === shown}
          key={tab.file}
          open={open}
          tab={tab}
        />
      ))}
    </nav>
  );
}
