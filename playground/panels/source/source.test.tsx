/**
 * @vitest-environment happy-dom
 *
 * Source over a scripted session: the project's files read only, with where the program stands
 * marked on their lines, and the file a line link goes to.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { builds, ready, waiting } from '../testing/leave.test-kit.ts';
import {
  awaitedInLibrary,
  jobs,
  KIT,
  waitingInLibrary,
} from '../testing/leave-library.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Source } from './source.tsx';

afterEach(cleanup);

const panel = { default: Source };
const text = () => document.body.textContent ?? '';
const marked = () =>
  [...document.querySelectorAll('[data-mark]')].map(
    (line) => `${line.getAttribute('data-line')}:${line.getAttribute('data-mark')}`,
  );

describe('Source', () => {
  it('waits for a build that works', () => {
    paneled(panel, [builds.compiling]);
    expect(text()).toContain('Waiting for a build that works');
  });

  it('shows a file of the build, read as the session gives it', async () => {
    const { sentOf } = paneled(panel, ready);
    await waitFor(() => expect(text()).toContain('line 24'));
    expect(sentOf('source')).toEqual([{ kind: 'source', file: 'main.ista' }]);
    expect(marked()).toEqual([]);
  });

  it('marks the lines where the program stands', async () => {
    paneled(panel, waiting);
    await waitFor(() => expect(marked()).toEqual(['12:at', '18:at']));
  });

  it('shows the file picked, until a link goes to a line of another', async () => {
    const { sentOf, view } = paneled(panel, waiting);
    fireEvent.click(screen.getByRole('radio', { name: 'hr.ista' }));
    await waitFor(() =>
      expect(sentOf('source').at(-1)).toEqual({ kind: 'source', file: 'hr.ista' }),
    );
    act(() => view.openSource({ module: '/pkg/main', line: 17, column: 3 }));
    expect(screen.getByRole('radio', { name: 'main.ista' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });
});

describe('Source, by the files of the build', () => {
  const { taken } = builds.ready;
  const listed = taken.files ?? [];

  it('opens at the file the program starts in, never the first by name', async () => {
    const files = [
      { path: 'a-first.ista', module: '/pkg/a-first', changed: false, whose: 'author' as const },
      ...listed,
    ];
    const { sentOf } = paneled(panel, [{ ...builds.ready, taken: { ...taken, files } }]);
    await waitFor(() => expect(sentOf('source')).toEqual([{ kind: 'source', file: 'main.ista' }]));
  });

  it('lists the files of a project of many to choose from, where a few stand side by side', async () => {
    const more = ['a', 'b', 'c'].map((name) => ({
      path: `${name}.ista`,
      module: `/pkg/${name}`,
      changed: false,
      whose: 'author' as const,
    }));
    const { sentOf } = paneled(panel, [
      { ...builds.ready, taken: { ...taken, files: [...listed, ...more] } },
    ]);
    expect(screen.queryByRole('radio')).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: 'File' }), {
      target: { value: '/pkg/b' },
    });
    await waitFor(() =>
      expect(sentOf('source').at(-1)).toEqual({ kind: 'source', file: 'b.ista' }),
    );
  });
});

describe('Source, by a library the program links', () => {
  it('follows the line stood on into its file, and says whose that is', async () => {
    const { sentOf, view } = paneled(panel, waitingInLibrary);
    expect(text()).not.toContain(KIT);
    act(() => view.look({ run: 1, moment: awaitedInLibrary }));
    await waitFor(() =>
      expect(sentOf('source').at(-1)).toEqual({ kind: 'source', file: jobs.path }),
    );
    expect(text()).toContain(KIT);
    await waitFor(() => expect(marked()).toContain('3:replay'));
    act(() => view.look(undefined));
    expect(text()).not.toContain(KIT);
  });
});

describe('Source, by a build behind the code', () => {
  it.each(['behind', 'offered'] as const)(
    'says the lines may have moved once the code is ahead of the build that runs: %s',
    async (standing) => {
      paneled(panel, [...waiting, builds[standing]]);
      await waitFor(() => expect(text()).toContain('line 24'));
      expect(text()).toContain('Lines may have moved');
    },
  );

  it('says nothing of moved lines while the build that runs is the latest', async () => {
    paneled(panel, waiting);
    await waitFor(() => expect(text()).toContain('line 24'));
    expect(text()).not.toContain('Lines may have moved');
  });
});
