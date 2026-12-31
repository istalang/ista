/**
 * Files, the frame's own side panel: the explorer over the files open on the page, listed and
 * drawn as any panel is (../../places/frame-own.ts).
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import type { BaseSession } from '../../../view/base-session.ts';
import { useFrameOwn } from '../../places/frame-own.ts';
import { tabInFront } from '../../places/main/main-open.ts';
import { Explorer } from './explorer.tsx';

export function Files({ session }: { readonly session: BaseSession }): ReactNode {
  const { page, edits, onFileOpened } = useFrameOwn();
  // The file in front alone is marked: under a panel's tab the editor's file is not what is looked at.
  const front = tabInFront(useSyncExternalStore(page.open.subscribe, page.open.get));
  const unsaved = useSyncExternalStore(page.unsaved.subscribe, page.unsaved.get);
  return (
    <Explorer
      edits={edits}
      onOpened={onFileOpened}
      open={page.open}
      session={session}
      shown={front?.kind === 'file' ? front.file : undefined}
      unsaved={unsaved}
    />
  );
}
