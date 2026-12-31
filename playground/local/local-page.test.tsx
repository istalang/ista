/**
 * @vitest-environment happy-dom
 *
 * The local page over a shell: the frame, its source the shell's editor, with what the shell
 * says is unsaved and what it asks of a file the disk changed.
 */

import { stored } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { diskSource } from '../frame/code/edited-source.test-kit.ts';
import { button, message } from '../frame/framed.test-kit.tsx';
import type { SourceQuestion } from '../frame/message/message.tsx';
import { scripted } from '../kit/scripted.test-kit.ts';
import { waiting } from '../panels/testing/leave.test-kit.ts';
import { LocalPage } from './local-page.tsx';
import type { LocalShell } from './local-shell.ts';

// Which side panel is open is kept by the browser: each test begins as a first visit does.
beforeEach(() => localStorage.clear());
afterEach(cleanup);

const UNSAVED = 'Unsaved';

/** A shell over a scripted session, its editor an empty place, with what it says of its edits. */
function shown() {
  const script = scripted();
  const { files, open, look } = diskSource(script.view);
  const unsaved = stored<ReadonlySet<string>>(new Set());
  const asked = stored<SourceQuestion | undefined>(undefined);
  const saved: string[] = [];
  const shell: LocalShell = {
    view: script.view,
    editor: document.createElement('div'),
    onUnread: () => () => undefined,
    files,
    open,
    look,
    save: (file) => {
      saved.push(file);
      return Promise.resolve(undefined);
    },
    unsaved,
    asked,
    dispose: () => undefined,
  };
  render(<LocalPage loadPanel={() => Promise.reject(new Error('none'))} shell={shell} />);
  script.tell(...waiting);
  return { unsaved, asked, saved };
}

it('edits the files there are, and makes none: its explorer offers no new file', () => {
  shown();
  expect(screen.getByRole('button', { name: 'Fold all folders' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'New file' })).toBeNull();
});

it('marks a file the shell says is unsaved, and saves the one in front as Mod+S is pressed', () => {
  const { unsaved, saved } = shown();
  expect(screen.queryAllByTitle(UNSAVED)).toEqual([]);
  act(() => unsaved.set(new Set(['main.ista'])));
  expect(screen.queryAllByTitle(UNSAVED).length).toBeGreaterThan(0);
  fireEvent.keyDown(document, { key: 's', ctrlKey: true });
  expect(saved).toEqual(['main.ista']);
});

it('asks what the shell asks of a file the disk changed, and presses its answers', () => {
  const { asked } = shown();
  const pressed: string[] = [];
  act(() =>
    asked.set({
      words: 'main.ista changed on the disk while you edited it here.',
      actions: [
        { title: 'Load the disk’s', tone: 'fail', press: () => pressed.push('load') },
        { title: 'Keep mine', tone: 'plain', press: () => pressed.push('keep') },
      ],
    }),
  );
  expect(message()).toContain('changed on the disk');
  fireEvent.click(button('Keep mine'));
  expect(pressed).toEqual(['keep']);
});
