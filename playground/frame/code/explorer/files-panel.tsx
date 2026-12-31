/**
 * Files, the frame's own side panel: the explorer over the files open on the page, listed and
 * drawn as any panel is (../../places/frame-own.ts).
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import type { BaseSession } from '../../../view/base-session.ts';
import { useFrameOwn } from '../../places/frame-own.ts';
import { Explorer } from './explorer.tsx';

export function Files({ session }: { readonly session: BaseSession }): ReactNode {
  const { page, edits, onFileOpened } = useFrameOwn();
  const { shown } = useSyncExternalStore(page.open.subscribe, page.open.get);
  return (
    <Explorer
      edits={edits}
      onOpened={onFileOpened}
      open={page.open}
      session={session}
      shown={shown}
    />
  );
}
