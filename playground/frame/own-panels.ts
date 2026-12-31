/**
 * The panels the frame draws itself, declared as every panel is: Files and Timeline need what
 * only the frame holds (places/frame-own.ts), and a panel may not import `frame/`. They are listed
 * before the built-ins (panels/built-in.ts), so Files is the first icon and Timeline the first
 * tab of the bottom panel.
 */

import { framePanelIds } from '@istalang/ista/playground';
import type { BuiltIn } from '../panels/built-in.ts';
import { Files } from './code/explorer/files-panel.tsx';
import { Timeline } from './timeline/timeline.tsx';

const panels = {
  files: { title: 'Files', place: { at: 'side', icon: 'files' }, panel: { default: Files } },
  timeline: { title: 'Timeline', place: { at: 'bottom' }, panel: { default: Timeline } },
} as const satisfies Record<keyof typeof framePanelIds, Omit<BuiltIn, 'id'>>;

export const framePanels: readonly BuiltIn[] = [
  { id: framePanelIds.files, ...panels.files },
  { id: framePanelIds.timeline, ...panels.timeline },
];
