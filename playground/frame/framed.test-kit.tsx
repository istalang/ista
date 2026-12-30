/**
 * The frame over a scripted session, as its component tests render and read it: each state of
 * the page is forced from the events a test tells.
 */

import type { EventBody } from '@istalang/ista/playground';
import { render, screen } from '@testing-library/react';
import type { LoadPanel } from '../kit/panel.ts';
import { type Scripted, scripted } from '../kit/scripted.test-kit.ts';
import { Frame, type FrameSource } from './frame.tsx';

const noPanels: LoadPanel = () => Promise.reject(new Error('no panel is listed'));

/** A page reading the project's files, every file empty. */
export const local: FrameSource = { read: () => Promise.resolve({ text: '', spans: [] }) };

/** The frame rendered over a script told `events`, its commands answered as `answered` says. */
export function framed(
  events: readonly EventBody[],
  source: FrameSource = local,
  loadPanel: LoadPanel = noPanels,
  answered?: Parameters<typeof scripted>[0],
): Scripted {
  const script = scripted(answered);
  render(<Frame loadPanel={loadPanel} source={source} view={script.view} />);
  script.tell(...events);
  return script;
}

export const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name });

export const timeline = (): HTMLElement => screen.getByRole('region', { name: 'Timeline' });

/** Every message the page shows, the one under the header among them. */
export const message = (): string =>
  screen
    .queryAllByRole('status')
    .map(({ textContent }) => textContent)
    .join(' | ');
