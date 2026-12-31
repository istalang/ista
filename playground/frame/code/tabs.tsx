/**
 * The tabs of the main area (../places/main/main-open.ts) in the order they were opened, the one in
 * front marked: a file's, one only looked at in italics, or a panel's, which whoever draws panels
 * draws as the same tab (`Tab`). A press shows a tab, a second keeps it, the middle button or its
 * cross closes it.
 */

import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';
import { ActionIcon } from '../../kit/blocks/icon.tsx';
import { fileName } from '../../kit/words/sites.ts';
import { type MainOpen, type OpenFile, type OpenPanel, tabId } from '../places/main/main-open.ts';
import { UnsavedDot } from './unsaved-dot.tsx';

const LABEL = 'Open tabs';
const CHANGED = 'Changed since the last build';

/** A tab of the main area, whatever it shows: what names it, and the cross that closes it. */
export function Tab({
  isShown,
  name,
  hint,
  tone = '',
  isPreview = false,
  onShow,
  onKeep,
  onClose,
  isUnsaved = false,
  children,
}: {
  readonly isShown: boolean;
  /** Edited and not saved: a dot stands where its cross is, until the pointer is over the tab. */
  readonly isUnsaved?: boolean;
  /** What it is called, by which its cross is named. */
  readonly name: string;
  /** What it is in full, said as the pointer rests on it. */
  readonly hint?: string;
  /** The classes of its words, where they are not the usual ones. */
  readonly tone?: string;
  readonly isPreview?: boolean;
  readonly onShow: () => void;
  /** A second press: what is only looked at is kept. */
  readonly onKeep?: () => void;
  readonly onClose: () => void;
  /** What it shows of itself: its words, and what stands beside them. */
  readonly children: ReactNode;
}): ReactNode {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isShown) {
      place.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [isShown]);
  const usual = isShown ? 'text-ink' : 'text-mute';
  return (
    <div
      className={`group flex flex-none items-center border-line border-r pr-1 ${isShown ? 'bg-code shadow-[inset_0_2px_0_var(--color-ice)]' : 'bg-pane hover:bg-hover'}`}
      ref={place}
    >
      <button
        aria-pressed={isShown}
        className={`flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap border-0 bg-transparent pr-1.5 pl-3 font-mono text-[12.5px] small:min-h-11 ${isPreview ? 'italic' : ''} ${tone === '' ? usual : tone}`}
        data-preview={isPreview}
        onAuxClick={({ button }) => {
          if (button === 1) {
            onClose();
          }
        }}
        onClick={onShow}
        onDoubleClick={onKeep}
        title={hint}
        type="button"
      >
        {children}
      </button>
      <button
        aria-label={`Close ${name}`}
        className={`grid size-5 cursor-pointer place-items-center rounded border-0 bg-transparent text-mute hover:bg-line hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 small:size-9 small:opacity-100 ${isShown || isUnsaved ? '' : 'opacity-0'}`}
        onClick={onClose}
        type="button"
      >
        {isUnsaved ? <UnsavedDot className="group-hover:hidden" /> : null}
        <span className={isUnsaved ? 'hidden group-hover:contents' : 'contents'}>
          <ActionIcon name="close" />
        </span>
      </button>
    </div>
  );
}

function FileTab({
  tab: { file, isPreview },
  isShown,
  hasErrors,
  isChanged,
  isUnsaved,
  open,
}: {
  readonly tab: OpenFile;
  readonly isUnsaved: boolean;
  readonly isShown: boolean;
  readonly hasErrors: boolean;
  /** Its text is another than the build's in use. */
  readonly isChanged: boolean;
  readonly open: MainOpen;
}): ReactNode {
  const name = fileName(file);
  return (
    <Tab
      hint={file}
      isPreview={isPreview}
      isShown={isShown}
      isUnsaved={isUnsaved}
      name={name}
      onClose={() => open.close(file)}
      onKeep={() => open.keep(file)}
      onShow={() => open.look(file)}
      tone={hasErrors ? 'text-err' : ''}
    >
      {name}
      {isChanged ? (
        <span
          className="ml-0.5 inline-block size-2 rounded-full bg-ink align-middle"
          role="img"
          title={CHANGED}
        />
      ) : null}
    </Tab>
  );
}

export function MainTabs({
  open,
  errors,
  panelTab,
  changed,
  unsaved,
}: {
  readonly open: MainOpen;
  /** The files edited and not saved. */
  readonly unsaved: ReadonlySet<string>;
  /** How many errors the code of each file has. */
  readonly errors: ReadonlyMap<string, number>;
  /** A panel's tab, keyed, drawn by whoever draws panels. */
  readonly panelTab: (tab: OpenPanel, isShown: boolean) => ReactNode;
  /** The files whose text is another than the build's in use. */
  readonly changed: readonly string[];
}): ReactNode {
  const { tabs, front } = useSyncExternalStore(open.subscribe, open.get);
  return (
    <nav
      aria-label={LABEL}
      className="flex min-w-0 flex-1 self-stretch overflow-x-auto [scrollbar-width:none]"
    >
      {tabs.map((tab) =>
        tab.kind === 'file' ? (
          <FileTab
            hasErrors={errors.has(tab.file)}
            isChanged={changed.includes(tab.file)}
            isShown={tabId(tab) === front}
            isUnsaved={unsaved.has(tab.file)}
            key={tabId(tab)}
            open={open}
            tab={tab}
          />
        ) : (
          panelTab(tab, tabId(tab) === front)
        ),
      )}
    </nav>
  );
}
