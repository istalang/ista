/**
 * @vitest-environment happy-dom
 *
 * The files of a page that edits them, in the frame: made, renamed and deleted from the explorer,
 * the tabs over the code following, and an error marked where its file is listed.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { builds, ready } from '../../../panels/testing/leave.test-kit.ts';
import type { EditedSource } from '../../frame.tsx';
import { button, framed, message } from '../../framed.test-kit.tsx';
import { editedSource } from '../edited-source.test-kit.ts';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const filesToggle = /^Files \(/u;
const withErrors = /^main\.ista, \d+ errors?$/u;
const row = (name: string | RegExp) => screen.getByRole('row', { name });
const rows = () => screen.getAllByRole('row').map((each) => each.getAttribute('aria-label'));

function editing(files: readonly string[]): EditedSource {
  const source = editedSource(files);
  framed(ready, source);
  return source;
}

/** Types `name` in the field that asks for one, and takes it. */
function named(field: string, name: string): void {
  const input = screen.getByRole('textbox', { name: field });
  fireEvent.change(input, { target: { value: name } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

const shown = () => screen.getByRole('textbox', { name: 'Editor' }).dataset.file;

describe('the explorer of an edited project', () => {
  it('makes a file, its folders with it, and opens it kept', () => {
    const { files, open } = editing(['main.ista']);
    fireEvent.click(button('New file'));
    named('Name of the new file', 'orders/buy');
    expect(files.get().files).toEqual(['main.ista', 'orders/buy.ista']);
    expect(open.get()).toEqual({
      tabs: [
        { file: 'main.ista', isPreview: false },
        { file: 'orders/buy.ista', isPreview: false },
      ],
      shown: 'orders/buy.ista',
    });
    expect(rows()).toEqual(['orders', 'buy.ista', 'main.ista']);
  });

  it('says why a name is refused, and makes nothing of it', () => {
    const { files } = editing(['main.ista']);
    fireEvent.click(button('New file'));
    named('Name of the new file', 'main');
    expect(screen.getByRole('alert').textContent).toBe('main.ista is there already.');
    expect(files.get().files).toEqual(['main.ista']);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name of the new file' }), {
      key: 'Escape',
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(rows()).toEqual(['main.ista']);
  });

  it('makes a folder with nothing in it', () => {
    const { files } = editing(['main.ista']);
    fireEvent.click(button('New folder'));
    named('Name of the new folder', 'orders');
    expect(files.get()).toEqual({ files: ['main.ista'], folders: ['orders'] });
    expect(rows()).toEqual(['orders', 'main.ista']);
  });
});

describe('the explorer, over a file or a folder there is', () => {
  it('renames a file by F2, its tab going with it', () => {
    const { files, open } = editing(['main.ista', 'prices.ista']);
    fireEvent.click(row('prices.ista'));
    fireEvent.keyDown(row('prices.ista'), { key: 'F2' });
    named('New name', 'costs');
    expect(files.get().files).toEqual(['main.ista', 'costs.ista']);
    expect(shown()).toBe('costs.ista');
    expect(open.get().tabs.map(({ file }) => file)).toEqual(['main.ista', 'costs.ista']);
  });

  it('asks before a folder is deleted with what it holds, and closes their tabs', () => {
    const { files, open } = editing(['main.ista', 'orders/buy.ista', 'orders/sell.ista']);
    fireEvent.click(row('orders'));
    fireEvent.click(row('buy.ista'));
    fireEvent.keyDown(row('orders'), { key: 'Delete' });
    expect(message()).toContain('Delete orders and the 2 files in it?');
    fireEvent.click(button('Keep it'));
    expect(files.get().files).toContain('orders/buy.ista');
    fireEvent.keyDown(row('orders'), { key: 'Delete' });
    fireEvent.click(button('Delete orders'));
    expect(files.get().files).toEqual(['main.ista']);
    expect(open.get().shown).toBe('main.ista');
  });

  it('asks no more of a deletion once the project has other files, as another example’s', () => {
    const { files } = editing(['main.ista', 'prices.ista']);
    fireEvent.keyDown(row('prices.ista'), { key: 'Delete' });
    expect(message()).toContain('Delete prices.ista?');
    act(() => files.create('other.ista'));
    expect(message()).not.toContain('Delete prices.ista?');
  });

  it('neither renames nor deletes the program’s own file', () => {
    editing(['main.ista', 'prices.ista']);
    expect(screen.queryByRole('button', { name: 'What to do with main.ista' })).toBeNull();
    expect(button('What to do with prices.ista')).toBeDefined();
    fireEvent.keyDown(row('main.ista'), { key: 'Delete' });
    fireEvent.keyDown(row('main.ista'), { key: 'F2' });
    expect(message()).not.toContain('Delete');
    expect(screen.queryByRole('textbox', { name: 'New name' })).toBeNull();
  });

  it('marks a file with errors, and says how many', async () => {
    framed([builds.neverWorked], editedSource(['main.ista', 'prices.ista']));
    await waitFor(() => expect(row(withErrors)).toBeDefined());
    expect(row('prices.ista')).toBeDefined();
  });
});

describe('the tabs over the code', () => {
  it('show the one beside the one closed, and say when none is open', () => {
    editing(['main.ista', 'prices.ista']);
    fireEvent.click(row('prices.ista'));
    fireEvent.click(button('Close prices.ista'));
    expect(shown()).toBe('main.ista');
    fireEvent.click(button('Close main.ista'));
    expect(screen.getByRole('region', { name: 'Code' }).textContent).toContain('No file is open');
  });

  it('keep a file whose row is pressed twice, wherever on the row', () => {
    const { open } = editing(['main.ista', 'prices.ista']);
    fireEvent.click(row('prices.ista'));
    const icon = row('prices.ista').querySelector('svg');
    fireEvent.doubleClick(icon as SVGElement);
    expect(open.get().tabs).toContainEqual({ file: 'prices.ista', isPreview: false });
  });

  it('are left to the explorer’s button and its key', () => {
    editing(['main.ista']);
    const files = () => screen.queryByRole('region', { name: 'Files' });
    expect(files()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: filesToggle }));
    expect(files()).toBeNull();
    // What a person chose is kept for the next page.
    cleanup();
    editing(['main.ista']);
    expect(files()).toBeNull();
    fireEvent.keyDown(document.body, { key: 'b', ctrlKey: true });
    expect(files()).not.toBeNull();
  });
});

describe('the edges of the page', () => {
  it('move by the arrow keys, are kept, and go back at a second press', () => {
    editing(['main.ista']);
    const edge = () => screen.getByRole('separator', { name: 'Width of the files' });
    const width = () => screen.getByRole('region', { name: 'Files' }).style.width;
    const first = width();
    fireEvent.keyDown(edge(), { key: 'ArrowRight' });
    const moved = width();
    expect(moved).not.toBe(first);
    cleanup();
    editing(['main.ista']);
    expect(width()).toBe(moved);
    fireEvent.doubleClick(edge());
    expect(width()).toBe(first);
  });

  it('are dragged while the pointer is held alone: one the browser took back resizes nothing', () => {
    editing(['main.ista']);
    const edge = screen.getByRole('separator', { name: 'Width of the files' });
    const width = () => screen.getByRole('region', { name: 'Files' }).style.width;
    fireEvent.pointerDown(edge, { button: 0, pointerId: 1, clientX: 200 });
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 260 });
    const dragged = width();
    expect(dragged).not.toBe('');
    edge.releasePointerCapture(1);
    fireEvent.pointerMove(edge, { pointerId: 1, clientX: 400 });
    expect(width()).toBe(dragged);
  });

  it('follow the pointer back to where it was pressed', () => {
    editing(['main.ista']);
    const edge = screen.getByRole('separator', { name: 'Width of the files' });
    const width = () => screen.getByRole('region', { name: 'Files' }).style.width;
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
