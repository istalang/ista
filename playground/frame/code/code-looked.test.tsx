/**
 * @vitest-environment happy-dom
 *
 * The code as the page looks at it, as events come: its marks are the same object while nothing
 * they are read off changed, which is all that keeps an editor from drawing them again.
 */

import { everyPathShown, ownCodeShown, type RecordedStep } from '@istalang/ista/playground';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { waiting } from '../../panels/testing/leave.test-kit.ts';
import { site, welcomeStop } from '../../panels/testing/leave-history.test-kit.ts';
import {
  awaitedInLibrary,
  jobs,
  waitingInLibrary,
} from '../../panels/testing/leave-library.test-kit.ts';
import { type CodeLooked, useCodeLooked } from './code-looked.ts';

afterEach(cleanup);

it.each([
  ['at the present', undefined],
  ['at a place looked back at', { run: 1, moment: 0 }],
])(
  'gives the same marks %s through a clock that moves, and others at another place',
  (_where, position) => {
    const { view, tell } = scripted();
    tell(...waiting);
    view.look(position);
    expect(view.get().position).toEqual(position);
    const { result } = renderHook(() =>
      useCodeLooked({ now: usePlayground(view), command: view.send }, ownCodeShown),
    );
    const before = result.current.marks;
    const { clock = 0 } = view.get();
    tell({ kind: 'clock', now: clock + 1 });
    expect(view.get().clock).toBe(clock + 1);
    expect(result.current.marks).toBe(before);
    act(() => view.look(position === undefined ? { run: 1, moment: 0 } : undefined));
    expect(result.current.marks).not.toBe(before);
  },
);

const work = '/lib/kit/jobs.work';
const awaiting = 18;

/** The line calling the library, on its words: said at where they begin, a site made for the asking. */
const calling = {
  ...site(awaiting),
  words: { from: { line: awaiting, column: 9 }, to: { line: awaiting, column: 20 } },
};

/** The context's steps up to where it waits in the library (`waitingInLibrary`): its line calling the library, then the library's. */
const intoLibrary: readonly RecordedStep[] = [
  { step: 0, frame: 0, kind: 'call', function: '/pkg/main.welcome', parent: undefined, inputs: [] },
  {
    step: welcomeStop,
    frame: 0,
    kind: 'statement',
    site: calling,
    changed: [{ name: 'days', value: { kind: 'int', text: '3' } }],
    over: 9,
  },
  { step: welcomeStop + 1, frame: 1, kind: 'call', function: work, parent: 0, inputs: [] },
  {
    step: welcomeStop + 2,
    frame: 1,
    kind: 'statement',
    site: { function: work, module: jobs.module, line: 3, column: 3 },
    changed: [],
    over: 9,
  },
];

/** How many lines of `marks` have a value written beside them: none before the record is read. */
const valuesWritten = ({ byModule }: CodeLooked['marks']): number =>
  [...byModule.values()].reduce((count, { values }) => count + values.size, 0);

const libraryLine = { module: jobs.module, line: 3 };
const looking = { run: 1, moment: awaitedInLibrary };

it.each([
  [
    'looked back at, on the line that called it, the library hidden',
    looking,
    ownCodeShown,
    site(awaiting),
  ],
  ['looked back at, on its own line, the library shown', looking, everyPathShown, libraryLine],
  [
    'at the present, on the line that called it, the library hidden',
    undefined,
    ownCodeShown,
    site(awaiting),
  ],
  ['at the present, on its own line, the library shown', undefined, everyPathShown, libraryLine],
])('stands a wait inside a library, %s', async (_where, position, paths, line) => {
  const { view, tell } = scripted((command) =>
    command.kind === 'steps'
      ? { result: { first: 0, steps: intoLibrary.filter(({ step }) => step <= command.to) } }
      : undefined,
  );
  tell(...waitingInLibrary);
  view.look(position);
  // While it plays, the present follows into a library only what is selected.
  view.select({ context: 'welcome' });
  expect(view.get().position).toEqual(position);
  const { result } = renderHook(() =>
    useCodeLooked({ now: usePlayground(view), command: view.send }, paths),
  );
  await waitFor(() => expect(result.current.isRead).toBe(true));
  expect(result.current.at).toMatchObject({ module: line.module, line: line.line });
  // Looking back, the marks are of the record, which a line of a path shown is known before:
  // read to its end, it wrote a value beside a line.
  if (position !== undefined) {
    await waitFor(() => expect(valuesWritten(result.current.marks)).toBeGreaterThan(0));
  }
  // The same line and marks while nothing they are read off changed, a stand's words and all.
  const { at, marks } = result.current;
  const { clock = 0 } = view.get();
  tell({ kind: 'clock', now: clock + 1 });
  await waitFor(() => expect(view.get().clock).toBe(clock + 1));
  expect(result.current.at).toBe(at);
  expect(result.current.marks).toBe(marks);
});
