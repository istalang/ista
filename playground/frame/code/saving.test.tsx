/**
 * @vitest-environment happy-dom
 *
 * Saving, the frame's part of it (docs/arch/playground.md, Editing): one key in either shell,
 * each shell's own save behind it, and the mark of a file edited and not saved.
 */

import { stored } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { builds, ready, waiting } from '../../panels/testing/leave.test-kit.ts';
import type { EditedSource } from '../frame.tsx';
import { framed, message } from '../framed.test-kit.tsx';
import { diskSource, editedSource } from './edited-source.test-kit.ts';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const UNSAVED = 'Unsaved';
const CHANGED = 'Changed since the last build';

/** Presses the platform's save key on the page; whether the browser was left its own doing of it. */
const savePressed = (): boolean => fireEvent.keyDown(document.body, { key: 's', ctrlKey: true });

/** A page over `source`, with the files it was asked to save. */
function saving(source: (given: Partial<EditedSource>) => EditedSource, why?: string) {
  const saved: string[] = [];
  const given = source({
    // A save is refused only of a file that had something to write.
    ...(why !== undefined && { unsaved: stored<ReadonlySet<string>>(new Set(['main.ista'])) }),
    save: (file) => {
      saved.push(file);
      return Promise.resolve(why);
    },
  });
  framed(waiting, given);
  return { saved, open: given.open };
}

const shells = {
  'the web shell': (given: Partial<EditedSource>) => editedSource(['main.ista'], given),
  'ista dev': (given: Partial<EditedSource>) => diskSource(undefined, given),
};

describe.each(Object.entries(shells))('the save key in %s', (_, source) => {
  it('saves the file in front as its shell saves, and is never the browser’s', () => {
    const { saved } = saving(source);
    expect(savePressed()).toBe(false);
    expect(saved).toEqual(['main.ista']);
  });

  it('saves nothing of a file the page does not edit, and is still not the browser’s', () => {
    const { saved, open } = saving(source);
    act(() => open.look('../kit/api.ista'));
    expect(savePressed()).toBe(false);
    expect(saved).toEqual([]);
  });

  it('says why a file was not saved', async () => {
    saving(source, 'main.ista changed on the disk since the page read it: nothing was written.');
    savePressed();
    await waitFor(() => expect(message()).toContain('nothing was written'));
  });
});

describe('why a file was not saved', () => {
  const refusal = 'main.ista changed on the disk since the page read it: nothing was written.';

  /** A page whose file is unsaved and whose save answers `answers`, one a press. */
  function refusedThen(...answers: readonly (string | undefined)[]) {
    const unsaved = stored<ReadonlySet<string>>(new Set(['main.ista']));
    const left = [...answers];
    framed(waiting, diskSource(undefined, { unsaved, save: () => Promise.resolve(left.shift()) }));
    return unsaved;
  }

  it('is said no more once a later save wrote the file, typed in again or not', async () => {
    refusedThen(refusal, undefined);
    savePressed();
    await waitFor(() => expect(message()).toContain('nothing was written'));
    // Written, and still unsaved by what was typed meanwhile.
    savePressed();
    await waitFor(() => expect(message()).not.toContain('nothing was written'));
  });

  it('is said no more once the file is unsaved no longer: the disk’s text loaded', async () => {
    const unsaved = refusedThen(refusal);
    savePressed();
    await waitFor(() => expect(message()).toContain('nothing was written'));
    act(() => unsaved.set(new Set()));
    expect(message()).not.toContain('nothing was written');
  });
});

describe('a file changed since the last build', () => {
  it('has a mark of its own on its tab, none an unsaved file’s dot is taken for', () => {
    const unsaved = stored<ReadonlySet<string>>(new Set(['main.ista']));
    framed([...ready, builds.ahead], editedSource(['main.ista'], { unsaved }));
    const tabs = within(screen.getByRole('navigation', { name: 'Open tabs' }));
    const [dot, changed] = [tabs.getByTitle(UNSAVED), tabs.getByTitle(CHANGED)];
    expect(changed.dataset.mark).toBe('changed');
    expect(dot.dataset.mark).toBe('unsaved');
    expect(changed.className).not.toBe(dot.className);
  });
});

describe('a file edited and not saved', () => {
  it('is marked on its tab and in the files’ tree, until it is saved', () => {
    const unsaved = stored<ReadonlySet<string>>(new Set());
    framed(waiting, editedSource(['main.ista', 'prices.ista'], { unsaved }));
    const marked = () => [
      within(screen.getByRole('navigation', { name: 'Open tabs' })).queryAllByTitle(UNSAVED).length,
      within(screen.getByRole('article', { name: 'Files' })).queryAllByTitle(UNSAVED).length,
    ];
    expect(marked()).toEqual([0, 0]);
    // `prices.ista` has no tab: its mark is the tree's alone.
    act(() => unsaved.set(new Set(['main.ista', 'prices.ista'])));
    expect(marked()).toEqual([1, 2]);
    act(() => unsaved.set(new Set()));
    expect(marked()).toEqual([0, 0]);
  });

  it('is never marked where a shell keeps every edit as it is made', () => {
    framed(waiting, editedSource());
    expect(screen.queryAllByTitle(UNSAVED)).toEqual([]);
  });
});
