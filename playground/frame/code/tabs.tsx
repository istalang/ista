/**
 * The tabs of the main area (../places/main/main-open.ts) in the order they were opened, the one in
 * front marked: a file's, one only looked at in italics, or a panel's, which whoever draws panels
 * draws as the same tab (../places/main/tab.tsx). A press shows a tab, a second keeps it, the
 * middle button or its cross closes it.
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import { fileName } from '../../kit/words/sites.ts';
import { type MainOpen, type OpenFile, type OpenPanel, tabId } from '../places/main/main-open.ts';
import { Tab } from '../places/main/tab.tsx';
import { ChangedMark, UnsavedDot } from './file-marks.tsx';

const LABEL = 'Open tabs';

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
      mark={isUnsaved ? <UnsavedDot /> : undefined}
      name={name}
      onClose={() => open.close(file)}
      onKeep={() => open.keep(file)}
      onShow={() => open.look(file)}
      tone={hasErrors ? 'text-err' : ''}
    >
      {name}
      {isChanged ? <ChangedMark className="ml-0.5" /> : null}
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
