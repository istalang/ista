/**
 * @vitest-environment happy-dom
 *
 * The code of a page that reads the project's files, in the frame over a scripted session: the
 * file the program begins in open first, where the program stands marked on its lines, the file a
 * line gone to is in, and a library's said to be one.
 */

import type { EventBody } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { scripted } from '../../../kit/scripted.test-kit.ts';
import { builds, ready, waiting } from '../../../panels/testing/leave.test-kit.ts';
import {
  awaitedInLibrary,
  jobs,
  KIT,
  waitingInLibrary,
} from '../../../panels/testing/leave-library.test-kit.ts';
import { Frame } from '../../frame.tsx';

// Which side panel is open is kept by the browser: each test begins as a first visit does.
beforeEach(() => localStorage.clear());
afterEach(cleanup);

const noPanels = () => Promise.reject(new Error('no panel is listed'));

/** The frame over a session that told `events`, its files read by the `source` command. */
function reading(events: readonly EventBody[]) {
  const script = scripted();
  render(<Frame loadPanel={noPanels} source={{ read: script.read }} view={script.view} />);
  script.tell(...events);
  return script;
}

const code = () => screen.getByRole('region', { name: 'Main area' });
const text = () => code().textContent ?? '';
const marked = () =>
  [...document.querySelectorAll('[data-mark]')].map(
    (line) => `${line.getAttribute('data-line')}:${line.getAttribute('data-mark')}`,
  );
const errorAt = /^main\.ista:12/u;
/** The files open, a preview between `~`, the one shown between brackets. */
const tabs = () =>
  [
    ...screen
      .getByRole('navigation', { name: 'Open tabs' })
      .querySelectorAll<HTMLElement>('[data-preview]'),
  ].map((tab) => {
    const name = tab.dataset.preview === 'true' ? `~${tab.textContent}~` : tab.textContent;
    return tab.getAttribute('aria-pressed') === 'true' ? `[${name}]` : name;
  });
const row = (name: string | RegExp) => screen.getByRole('row', { name });

describe('the code of a page that reads the files', () => {
  it('has no file open before a build names one', () => {
    reading([builds.compiling]);
    expect(text()).toContain('No file is open');
    expect(document.body.textContent).toContain('listed once a build is made');
  });

  it('opens the file the program begins in, never the first by name, read as the session gives it', async () => {
    const { project } = builds.ready;
    const files = [
      { path: 'a-first.ista', module: '/pkg/a-first', whose: 'author' as const },
      ...project.files,
    ];
    const { sentOf } = reading([{ ...builds.ready, project: { ...project, files } }]);
    await waitFor(() => expect(text()).toContain('line 24'));
    expect(sentOf('source')).toEqual([{ kind: 'source', file: 'main.ista' }]);
    expect(tabs()).toEqual(['[main.ista]']);
    expect(marked()).toEqual([]);
  });

  it('marks the lines where the program stands', async () => {
    reading(waiting);
    await waitFor(() => expect(marked()).toEqual(['12:at', '18:at']));
  });

  it('opens a file pressed in the preview tab, and keeps it at a second press', async () => {
    const { sentOf, view } = reading(ready);
    fireEvent.click(row('hr.ista'));
    await waitFor(() =>
      expect(sentOf('source').at(-1)).toEqual({ kind: 'source', file: 'hr.ista' }),
    );
    expect(tabs()).toEqual(['main.ista', '[~hr.ista~]']);
    fireEvent.doubleClick(within(row('hr.ista')).getByText('hr.ista'));
    expect(tabs()).toEqual(['main.ista', '[hr.ista]']);
    act(() => view.openSource({ module: '/pkg/main', line: 17, column: 3 }));
    expect(tabs()).toEqual(['[main.ista]', 'hr.ista']);
  });

  it('lists the files alone: nothing is made, renamed or deleted of what is only read', () => {
    reading(ready);
    expect(row('hr.ista')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'New file' })).toBeNull();
    fireEvent.keyDown(row('hr.ista'), { key: 'Delete' });
    expect(document.body.textContent).not.toContain('can’t be undone');
  });
});

describe('the errors of the code read', () => {
  it('are listed under it, each leading to its line', () => {
    const { view } = reading([builds.neverWorked]);
    fireEvent.click(within(code()).getByRole('button', { name: errorAt }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 12 });
    expect(tabs()).toEqual(['[main.ista]']);
  });
});

describe('the code read, by a library the program links', () => {
  it('follows the line stood on into its file, says whose that is, and comes back', async () => {
    const { sentOf, view } = reading(waitingInLibrary);
    expect(text()).not.toContain(KIT);
    act(() => view.look({ run: 1, moment: awaitedInLibrary }));
    await waitFor(() =>
      expect(sentOf('source').at(-1)).toEqual({ kind: 'source', file: jobs.path }),
    );
    expect(text()).toContain(`${KIT}read only`);
    await waitFor(() => expect(marked()).toContain('3:replay'));
    act(() => view.look(undefined));
    expect(text()).not.toContain(KIT);
    expect(tabs()[0]).toBe('[main.ista]');
  });

  it('lists the library’s files in a section of its own, folded at first', () => {
    reading(waitingInLibrary);
    expect(screen.queryByRole('treegrid', { name: KIT })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: KIT }));
    expect(
      within(screen.getByRole('treegrid', { name: KIT })).getAllByRole('row').length,
    ).toBeGreaterThan(0);
  });
});

describe('the code read, by a build behind the code', () => {
  it.each(['behind', 'offered'] as const)(
    'says the lines may have moved once the code is ahead of the build that runs: %s',
    async (standing) => {
      reading([...waiting, builds[standing]]);
      await waitFor(() => expect(text()).toContain('line 24'));
      expect(text()).toContain('Lines may have moved');
    },
  );

  it('says nothing of moved lines while the build that runs is the latest', async () => {
    reading(waiting);
    await waitFor(() => expect(text()).toContain('line 24'));
    expect(text()).not.toContain('Lines may have moved');
  });
});
