/**
 * The frame over a scripted session, as its component tests render and read it: each state of
 * the page is forced from the events a test tells.
 */

import type { EventBody } from '@istalang/ista/playground';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { LoadPanel } from '../kit/panel.ts';
import { type Scripted, scripted } from '../kit/scripted.test-kit.ts';
import { Frame, type FrameSource } from './frame.tsx';

const noPanels: LoadPanel = () => Promise.reject(new Error('no panel is listed'));

/** A page reading the project's files, every file empty. */
const local: FrameSource = { read: () => Promise.resolve({ text: '', spans: [] }) };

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

/** The icon of the side panel `title`, in the bar: pressed while its panel is open. */
export const icon = (title: string): HTMLElement =>
  within(screen.getByRole('navigation', { name: 'Side panels' })).getByRole('button', {
    name: title,
  });

/** Opens the side panel `title`, where it is not the one open. */
export function showSide(title: string): HTMLElement {
  if (icon(title).getAttribute('aria-pressed') !== 'true') {
    fireEvent.click(icon(title));
  }
  return screen.getByRole('article', { name: title });
}

/** The tab `title` of the bottom panel, its count after its title. */
export const bottomTab = (title: string): HTMLElement =>
  within(screen.getByRole('navigation', { name: 'Bottom panels' })).getByRole('button', {
    name: (name) => name.startsWith(title),
  });

/** The tabs of the main area, the files' and the panels', by what each says. */
export const mainTabs = (): readonly (string | null)[] =>
  within(screen.getByRole('navigation', { name: 'Open tabs' }))
    .getAllByRole('button')
    .filter((each) => !each.getAttribute('aria-label')?.startsWith('Close '))
    .map(({ textContent }) => textContent);

/** The head of the section `title` of the side panel open, its own or at its foot: its title and its count. */
export function sectionHead(title: string): HTMLElement {
  const [head] = screen
    .getAllByRole('button', { name: (name) => name.startsWith(title) })
    .filter((each) => each.hasAttribute('aria-expanded'));
  if (head === undefined) {
    throw new Error(`No section ${title} is drawn.`);
  }
  return head;
}

/** The panels drawn, by their titles, in the order of the page. */
export const openPanels = (): readonly (string | null)[] =>
  screen.getAllByRole('article').map((panel) => panel.getAttribute('aria-label'));

export const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name });

export const timeline = (): HTMLElement => screen.getByRole('region', { name: 'Timeline' });

/** Every message the page shows, the one under the header among them. */
export const message = (): string =>
  screen
    .queryAllByRole('status')
    .map(({ textContent }) => textContent)
    .join(' | ');
