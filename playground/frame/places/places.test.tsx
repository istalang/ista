/**
 * @vitest-environment happy-dom
 *
 * The places of the frame: a plug-in's panel drawn at each place it may say it stands at, opened
 * wherever that is, and what a person sets of the places kept.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ready, waiting } from '../../panels/testing/leave.test-kit.ts';
import { editedSource } from '../code/edited-source.test-kit.ts';
import {
  bottomTab,
  button,
  framed,
  icon,
  mainTabs,
  message,
  openPanels,
  sectionHead,
  showSide,
} from '../framed.test-kit.tsx';
import { loadPlaced, placed, tornItem } from './placed.test-kit.ts';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const underFiles = /^Under files/u;
const fileName = /^[\w.]+\.ista/u;
const playing = /^Play/u;
const text = (title: string) => screen.getByRole('article', { name: title }).textContent;
const pressed = (element: HTMLElement) => element.getAttribute('aria-pressed') === 'true';
const mainTab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Open tabs' })).getByRole('button', { name });

function plugged(source = editedSource(['main.ista', 'prices.ista'])) {
  const script = framed([...ready, placed], source, loadPlaced);
  return { script, source };
}

describe("a plug-in's panel, at the place it says it stands at", () => {
  it('is a side panel under its own icon, its count on the icon', async () => {
    plugged();
    await waitFor(() => expect(icon('Own side').textContent).toBe('3'));
    expect(openPanels()).not.toContain('Own side');
    showSide('Own side');
    await waitFor(() => expect(text('Own side')).toBe('own side, drawn'));
    expect(pressed(icon('Own side'))).toBe(true);
    expect(pressed(icon('Files'))).toBe(false);
  });

  it('is a section at the foot of the side panel it names, folded by its head, its count there', async () => {
    plugged();
    await waitFor(() => expect(sectionHead('Under files').textContent).toContain('2'));
    expect(openPanels().slice(0, 2)).toEqual(['Files', 'Under files']);
    fireEvent.click(sectionHead('Under files'));
    expect(openPanels()).not.toContain('Under files');
    expect(sectionHead('Under files').textContent).toContain('2');
    showSide('Debugger');
    expect(screen.queryByRole('button', { name: underFiles })).toBeNull();
  });

  it('is a tab of the bottom panel, after the timeline, its own buttons in the bar', async () => {
    plugged();
    const tabs = within(screen.getByRole('navigation', { name: 'Bottom panels' }));
    await waitFor(() => expect(bottomTab('Below').textContent).toBe('Below4'));
    expect(tabs.getAllByRole('button').map((each) => each.textContent)).toEqual([
      'Timeline',
      'Logs',
      'Below4',
    ]);
    expect(screen.queryByRole('button', { name: 'In the bar' })).toBeNull();
    fireEvent.click(bottomTab('Below'));
    await waitFor(() => expect(text('Below')).toBe('below, drawn'));
    const bar = screen.getByRole('navigation', { name: 'Bottom panels' }).parentElement;
    expect(within(bar as HTMLElement).getByRole('button', { name: 'In the bar' })).toBeDefined();
    expect(screen.queryByRole('button', { name: playing })).toBeNull();
  });

  it('is a tab of the main area per item, listed nowhere until it is opened, titled by its module', async () => {
    plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    expect(mainTabs()).toEqual(['main.ista']);
    fireEvent.click(button('Open a'));
    await waitFor(() => expect(text('Item')).toBe('item a, drawn'));
    fireEvent.click(button('Open b'));
    expect(text('Item')).toBe('item b, drawn');
    expect(mainTabs()).toEqual(['main.ista', 'Item a', 'Item b']);
    // A tab keeps its item itself: the view holds only what was opened last.
    fireEvent.click(mainTab('Item a'));
    expect(text('Item')).toBe('item a, drawn');
    expect(pressed(mainTab('Item a'))).toBe(true);
    expect(pressed(mainTab('main.ista'))).toBe(false);
  });
});

describe("a plug-in's panel whose title throws", () => {
  it('keeps a title that throws its own failure: the tab is titled as the panel and marked, its place says why', async () => {
    const { script } = plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    act(() => script.view.open('places/item', tornItem));
    await waitFor(() => expect(mainTabs()).toEqual(['main.ista', 'ItemError']));
    expect(text('Item')).toContain('This panel stopped working');
    expect(text('Item')).toContain('the title is torn');
  });
});

describe("a plug-in's section that names no side panel", () => {
  it('stands on its own, the page saying so', async () => {
    plugged();
    await waitFor(() => expect(message()).toContain('Lost asked to stand under “nowhere”'));
    showSide('Lost');
    await waitFor(() => expect(text('Lost')).toBe('lost, drawn'));
  });
});

describe('a tab of a panel in the main area, as the page says it', () => {
  it('is what its opener is told is in front, at its item, and no file is marked meanwhile', async () => {
    const { source } = plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    const inFront = (name: string) => button(name).getAttribute('aria-current') === 'true';
    /** The file's name the explorer marks, read off its row, which ends in the row's own menu. */
    const fileMarked = () =>
      screen
        .getByRole('article', { name: 'Files' })
        .querySelector('.bg-hover')
        ?.textContent?.match(fileName)?.[0];
    expect([inFront('Open a'), inFront('Open b'), fileMarked()]).toEqual([
      false,
      false,
      'main.ista',
    ]);
    fireEvent.click(button('Open a'));
    await waitFor(() => expect(inFront('Open a')).toBe(true));
    expect([inFront('Open b'), fileMarked()]).toEqual([false, undefined]);
    fireEvent.click(button('Open b'));
    expect([inFront('Open a'), inFront('Open b')]).toEqual([false, true]);
    // A file looked at is in front again, and marked.
    act(() => source.open.look('prices.ista'));
    expect([inFront('Open a'), inFront('Open b'), fileMarked()]).toEqual([
      false,
      false,
      'prices.ista',
    ]);
  });

  it('carries the icon its place names', async () => {
    plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    fireEvent.click(button('Open a'));
    await waitFor(() => expect(mainTab('Item a').querySelector('svg')).not.toBeNull());
    expect(mainTab('main.ista').querySelector('svg')).toBeNull();
  });
});

describe('a tab of a panel in the main area', () => {
  it('stands in front of the code until a file is looked at, the editor kept under it', async () => {
    const { source } = plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    fireEvent.click(button('Open a'));
    await waitFor(() => expect(text('Item')).toBe('item a, drawn'));
    expect(screen.getByRole('textbox', { name: 'Editor', hidden: true })).toBeDefined();
    // The code following the run shows its file under the panel, which a person put in front.
    act(() => source.open.lead('prices.ista'));
    expect(text('Item')).toBe('item a, drawn');
    act(() => source.open.look('prices.ista'));
    expect(screen.queryByRole('article', { name: 'Item' })).toBeNull();
    expect(mainTabs()).toEqual(['main.ista', 'Item a', 'prices.ista']);
    fireEvent.click(mainTab('Item a'));
    expect(text('Item')).toBe('item a, drawn');
    // The file shown is looked at again: its tab is pressed, and the code is in front.
    fireEvent.click(mainTab('prices.ista'));
    expect(screen.queryByRole('article', { name: 'Item' })).toBeNull();
  });

  it('closed, gives its place to the tab beside it, then to the code', async () => {
    plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    fireEvent.click(button('Open a'));
    fireEvent.click(button('Open b'));
    await waitFor(() => expect(text('Item')).toBe('item b, drawn'));
    fireEvent.click(button('Close Item b'));
    expect(text('Item')).toBe('item a, drawn');
    fireEvent.click(button('Close Item a'));
    expect(screen.queryByRole('article', { name: 'Item' })).toBeNull();
    expect(mainTabs()).toEqual(['main.ista']);
  });

  it('named by no panel is said, and opens nothing', async () => {
    const { script } = plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    act(() => script.view.open('places/nowhere'));
    await waitFor(() => expect(message()).toContain('No panel is named “places/nowhere”'));
    expect(mainTabs()).toEqual(['main.ista']);
  });

  it('is opened by the session too, by the key of its stand-in and its id', async () => {
    const { script } = plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    act(() => script.view.open('places/item', 'c'));
    await waitFor(() => expect(text('Item')).toBe('item c, drawn'));
    act(() => script.view.open('places/below'));
    await waitFor(() => expect(text('Below')).toBe('below, drawn'));
    act(() => script.view.open('places/under'));
    expect(openPanels()).toContain('Under files');
  });
});

describe('a panel in front of the code', () => {
  it('in front leaves the errors of the code unsaid: the code view says them', async () => {
    plugged();
    await waitFor(() => expect(button('Open a')).toBeDefined());
    expect(document.body.textContent).toContain('No errors');
    fireEvent.click(button('Open a'));
    await waitFor(() => expect(text('Item')).toBe('item a, drawn'));
    expect(document.body.textContent).not.toContain('No errors');
    fireEvent.click(mainTab('main.ista'));
    expect(document.body.textContent).toContain('No errors');
  });
});

describe('a section asked for', () => {
  it('is brought in sight when it is asked for, not when it is drawn', async () => {
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    // The main area's tab in front is scrolled to as well: only a section's own are counted.
    const sighted = () =>
      scrolled.mock.contexts.filter(
        (drawn) => (drawn as Element).firstElementChild?.tagName === 'SECTION',
      ).length;
    const { script } = plugged();
    await waitFor(() => expect(openPanels()).toContain('Under files'));
    expect(sighted()).toBe(0);
    // Unfolded already: asked for again, it is brought in sight again.
    act(() => script.view.open('places/under'));
    act(() => script.view.open('places/under'));
    expect(sighted()).toBe(2);
    scrolled.mockRestore();
  });
});

describe('a panel open at two items', () => {
  it('keeps at each its item and what was typed there, into the next run', async () => {
    const { script } = plugged();
    const typed = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Typed' });
    await waitFor(() => expect(button('Open a')).toBeDefined());
    fireEvent.click(button('Open a'));
    await waitFor(() => expect(text('Item')).toBe('item a, drawn'));
    fireEvent.change(typed(), { target: { value: 'of a' } });
    fireEvent.click(button('Open b'));
    expect(typed().value).toBe('');
    fireEvent.click(mainTab('Item a'));
    // The view drops what it was last opened at as a run begins: the tab holds its item itself.
    script.tell(...waiting.slice(ready.length));
    expect(text('Item')).toBe('item a, drawn');
    expect(typed().value).toBe('of a');
    expect(mainTabs()).toEqual(['main.ista', 'Item a', 'Item b']);
  });
});

describe('the side panel', () => {
  const files = () => screen.queryByRole('region', { name: 'Files' });

  it('is shut by its icon and by its key, and what a person chose is kept', () => {
    plugged();
    expect(files()).not.toBeNull();
    fireEvent.click(icon('Files'));
    expect(files()).toBeNull();
    cleanup();
    plugged();
    expect(files()).toBeNull();
    fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true });
    expect(files()).not.toBeNull();
    showSide('Debugger');
    cleanup();
    plugged();
    expect(pressed(icon('Debugger'))).toBe(true);
    // Its key is the files': from another side panel it opens them.
    fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true });
    expect(files()).not.toBeNull();
  });
});

describe('the edges of the page', () => {
  const sideEdge = () => screen.getByRole('separator', { name: 'Width of the side panel' });
  const width = () => screen.getByRole('region', { name: 'Files' }).style.width;

  it('move by the arrow keys, are kept, and go back at a second press', () => {
    plugged();
    const first = width();
    fireEvent.keyDown(sideEdge(), { key: 'ArrowRight' });
    const moved = width();
    expect(moved).not.toBe(first);
    cleanup();
    plugged();
    expect(width()).toBe(moved);
    fireEvent.doubleClick(sideEdge());
    expect(width()).toBe(first);
  });

  it('size the bottom panel whole, whichever tab it shows', () => {
    plugged();
    const edge = screen.getByRole('separator', { name: 'Height of the bottom panel' });
    const height = () => (edge.parentElement as HTMLElement).style.height;
    fireEvent.keyDown(edge, { key: 'ArrowUp' });
    const moved = height();
    expect(moved).not.toBe('');
    fireEvent.click(bottomTab('Logs'));
    expect(height()).toBe(moved);
  });

  it('are dragged while the pointer is held alone: one the browser took back resizes nothing', () => {
    plugged();
    const edge = sideEdge();
    fireEvent.pointerDown(edge, { button: 0, pointerId: 1, clientX: 200 });
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 260 });
    const dragged = width();
    expect(dragged).not.toBe('');
    edge.releasePointerCapture(1);
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 400 });
    expect(width()).toBe(dragged);
  });

  it('follow the pointer back to where it was pressed', () => {
    plugged();
    const edge = sideEdge();
    fireEvent.pointerDown(edge, { button: 0, pointerId: 1, clientX: 200 });
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 201 });
    const beside = width();
    // A quick hand is heard far apart.
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 600 });
    expect(width()).not.toBe(beside);
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 200 });
    expect(width()).toBe(beside);
  });
});

describe('the bottom panel', () => {
  it('is shut to its bar at Control+`, and opened at the key or a tab', () => {
    plugged();
    const bottom = () =>
      screen.getByRole('navigation', { name: 'Bottom panels' }).closest('[data-part]');
    const isShut = () => bottom()?.querySelector('[role=separator]') === null;
    const toggled = () => fireEvent.keyDown(document.body, { key: '`', ctrlKey: true });
    expect(isShut()).toBe(false);
    toggled();
    expect(isShut()).toBe(true);
    // Its bar is left: the run's buttons and its tabs, none of them pressed.
    expect(
      within(bottom() as HTMLElement).queryByRole('group', { name: 'Run control' }),
    ).not.toBeNull();
    expect(pressed(bottomTab('Timeline'))).toBe(false);
    // Shut is a person's choice, kept as the side panel's is.
    cleanup();
    plugged();
    expect(isShut()).toBe(true);
    toggled();
    expect(isShut()).toBe(false);
    toggled();
    fireEvent.click(bottomTab('Logs'));
    expect(isShut()).toBe(false);
    expect(pressed(bottomTab('Logs'))).toBe(true);
  });
});

describe('an edge of the page, read', () => {
  it('tell the size their part is drawn at, never set or set, and the most it may be', () => {
    const drawn = 272;
    const pageSide = 1000;
    const measured = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function measuredBox(this: Element) {
        const width = this.getAttribute('data-part') === 'side' ? drawn : pageSide;
        return { width, height: pageSide } as DOMRect;
      });
    try {
      plugged();
      expect(
        screen
          .getByRole('separator', { name: 'Width of the side panel' })
          .getAttribute('aria-valuenow'),
      ).toBe(String(drawn));
      expect(
        screen
          .getByRole('separator', { name: 'Width of the side panel' })
          .getAttribute('aria-valuemax'),
      ).toBe(String(pageSide / 2));
    } finally {
      measured.mockRestore();
    }
  });
});
