/**
 * @vitest-environment happy-dom
 *
 * The debugger over a scripted session: where the whole stands in each state the canvas draws,
 * the tree of what ran, and of what is selected its line, values, call stack and saves.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  builds,
  busy,
  busySince,
  contextError,
  contextFailed,
  dueHeld,
  ended,
  held,
  ready,
  refused,
  waiting,
  welcomeFrame,
} from '../testing/leave.test-kit.ts';
import { timerDue } from '../testing/leave-history.test-kit.ts';
import { keys } from '../testing/leave-interface.test-kit.ts';
import { KIT, savedInLibrary, waitingInLibrary } from '../testing/leave-library.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const panel = { default: Debugger };
const text = () => document.body.textContent ?? '';
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const marked = () =>
  [...document.querySelectorAll('[data-mark]')].map(
    (line) => `${line.getAttribute('data-line')}:${line.getAttribute('data-mark')}`,
  );

const approveWait = /^approve/u;
const timerWait = /^timer/u;
const everyAwait = /^At every await/u;
const welcomeRow = /^welcome/u;
const savedRow = /Awaiting timer.*line 18/u;
const unknownName = /Unknown name/u;
const variablesHead = /Variables/u;
const timerDueHeld = /^timer.*Due, held$/u;
const libraryRow = /^delegate/u;
const decisionRow = /decision:/u;
const ownFrameRow = /^welcome.*main\.ista:18$/u;

const approveAwaited = /Awaiting approve.*line 12/u;
const ownSave = /^1\s*Awaiting timer.*line 18/u;
const librarySave = /^2\s*Awaiting timer.*jobs\.ista:3/u;

describe('the debugger, before a first start', () => {
  it('switches the pace before a first start, and not while no build runs or a start is refused', () => {
    const { sent, tell } = paneled(panel, ready);
    press(everyAwait);
    expect(sent).toEqual([{ kind: 'pause' }]);
    tell({ kind: 'run', run: 1, life: 'none', paused: true, build: 1 });
    expect(text()).toContain('Nothing passes until you step or play.');
    cleanup();
    paneled(panel, [builds.compiling]);
    expect(text()).toContain('Waiting for the first build');
    expect(screen.queryByRole('button', { name: everyAwait })).toBeNull();
    cleanup();
    paneled(panel, refused);
    expect(screen.queryByRole('button', { name: everyAwait })).toBeNull();
  });

  it('beside an editor, says to answer only where the program makes a call that can wait', () => {
    const [build, ...rest] = ready;
    paneled(panel, ready, { local: false });
    expect(text()).toContain('Press Run main, then answer the calls that wait for you.');
    cleanup();
    if (build?.kind !== 'build' || build.taken === undefined) {
      throw new Error('The ready fixture begins with its build.');
    }
    const { taken } = build;
    const alone = { ...taken, interface: { ...taken.interface, externs: [] } };
    paneled(panel, [{ ...build, taken: alone }, ...rest], { local: false });
    expect(text()).toContain('Press Run main. Pause first to step through it one timer at a time.');
    expect(text()).not.toContain('answer the calls');
  });
});

describe('the debugger, by how the whole stands', () => {
  it.each([
    ['the first build compiling', [builds.compiling], 'Compiling build 1'],
    ['no build that worked', [builds.neverWorked], 'Errors in your code, 1'],
    ['a build ready', ready, 'The build is ready. Start a function of the program in Start.'],
    ['a run waiting', waiting, '2 awaiting'],
    ['an answer held', held, 'Held: one answer.'],
    ['a timer due and held', dueHeld, 'Held: one timer.'],
    [
      'a line that reaches no await',
      busy,
      'It has not reached an await, so it may be an endless loop.',
    ],
    ['a start refused', refused, 'The program cannot start'],
    ['stopped', ended.stopped, 'Stopped'],
    ['finished', ended.finished, 'Panels show what they last held. The next start begins clean.'],
    ['a call crashed', ended.crashed, 'approve crashed: the office is closed.'],
    ['a panic', ended.panicked, 'requestLeave 1 panicked: index 4 is out of range.'],
    ['the runner lost', ended.failed, 'The runner failed: the runner was lost.'],
  ] as const)('with %s says so', (_state, events, words) => {
    paneled(panel, events);
    expect(text()).toContain(words);
  });

  it('says how long a line has run without reaching an await', () => {
    const seconds = 6000;
    vi.setSystemTime(busySince + seconds);
    paneled(panel, busy);
    expect(text()).toContain('Running for 6 seconds');
    vi.useRealTimers();
  });

  it('says a refused start started nothing, and why', () => {
    paneled(panel, refused);
    expect(text()).toContain('The stand-in mail failed to start: no outbox. Nothing was started');
    expect(text()).toContain('Nothing could start');
  });

  it('leads from an error in the code to its line', () => {
    const { view } = paneled(panel, [builds.neverWorked]);
    press(unknownName);
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 12 });
  });
});

describe('the debugger, by its tree', () => {
  it('draws each start and context under what made it, with what it waits for', () => {
    paneled(panel, waiting);
    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toEqual(
      expect.arrayContaining([
        'requestLeave 1not savedawaiting',
        'approvesince 09:00To answer',
        // A context by its function and first input, the name its program gave it beside.
        'welcome, ada@example.comwelcomeawaiting',
        'timersince 09:00, until Thu 5 Mar, 09:00Clock',
      ]),
    );
  });

  it('selects a row, and leads from a wait to where it is answered', () => {
    const { view } = paneled(panel, waiting);
    press(welcomeRow);
    expect(view.get().selection).toEqual({ context: 'welcome' });
    press(approveWait);
    expect(view.get().opened).toEqual({ panel: 'answer', item: 1 });
    press(timerWait);
    expect(view.get().opened?.panel).toBe('clock');
  });

  it('says an answered call is held while paused', () => {
    paneled(panel, held);
    expect(text()).toContain('Answered, held');
  });

  it('draws a context of a run that failed at its last save, and the failure as failed', () => {
    paneled(panel, ended.crashed);
    expect(text()).toContain('requestLeave 1not savedfailed');
    expect(text()).toContain('welcomeat its last save');
  });

  it('draws what never returned of a run that was stopped by what it was doing, ended', () => {
    paneled(panel, ended.stopped);
    expect(text()).toContain('requestLeave 1not savedawaiting, ended');
    expect(text()).toContain('welcomeawaiting, ended');
  });

  it('switches the pace, and has no switch once the run is over', () => {
    const { sent, tell } = paneled(panel, waiting);
    press(everyAwait);
    expect(sent).toEqual([{ kind: 'pause' }]);
    tell(...ended.stopped);
    expect(screen.queryByRole('button', { name: everyAwait })).toBeNull();
  });
});

describe('the debugger, by what is selected', () => {
  it('shows its line, its values as Ista writes them, its call stack and its saves', async () => {
    const { view, sentOf } = paneled(panel, waiting);
    act(() => view.select({ context: 'welcome' }));
    await waitFor(() => expect(text()).toContain('Variables of welcome'));
    // What stands is read by the frame its wait stands in, never by a step of the record.
    expect(sentOf('variables')).toEqual([
      { kind: 'variables', stream: 'context:welcome', frame: welcomeFrame },
    ]);
    expect(text()).toContain('to:"ada@example.com"');
    await waitFor(() => expect(marked()).toContain('18:at'));
    expect(text()).toContain('Source, main.ista');
    // A save pressed stands as the replay there: the page looks at that moment.
    press(savedRow);
    await waitFor(() => expect(text()).toContain('Replay, step'));
    await waitFor(() => expect(marked()).toContain('18:replay'));
    expect(screen.getByRole('button', { name: savedRow }).getAttribute('aria-current')).toBe(
      'true',
    );
  });
});

describe('the debugger, by where what is selected stopped', () => {
  it('lists the awaits of a start, which saves nothing', () => {
    const { view } = paneled(panel, waiting);
    act(() => view.select({ start: 'requestLeave#1' }));
    expect(text()).toContain('Awaits, not saved');
    expect(text()).toMatch(approveAwaited);
  });

  it('shows what a start returned, above the values it ended with', () => {
    const { view } = paneled(panel, ended.finished);
    act(() => view.select({ start: 'requestLeave#1' }));
    expect(text()).toContain('What it returned');
    expect(text()).toContain('returned:"declined"');
    expect(text()).toContain('Call stack');
  });
});

describe('the debugger, by what ended or holds what is selected', () => {
  it('says nothing is recorded of what has no record, and why a failure failed', () => {
    const { view } = paneled(panel, ended.panicked);
    act(() => view.select({ start: 'requestLeave#1' }));
    expect(text()).toContain('Nothing is recorded of it yet');
    expect(text()).toContain('Why it failed');
    expect(text()).toContain('index 4 is out of range');
  });

  it('leads from a failure to each line of the code it passed through, and names what it has no source of', () => {
    const { view } = paneled(panel, ended.panicked);
    act(() => view.select({ start: 'requestLeave#1' }));
    const [own, library] = within(
      screen.getByRole('list', { name: 'Where it failed' }),
    ).getAllByRole('listitem');
    expect(own?.textContent).toBe('requestLeavemain.ista:13');
    fireEvent.click(within(own as HTMLElement).getByRole('button', { name: 'main.ista:13' }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 13 });
    expect(library?.textContent).toBe('_runJob/std/runtime');
    expect(within(library as HTMLElement).queryByRole('button')).toBeNull();
  });

  it('folds a section, and keeps it folded', async () => {
    const { view } = paneled(panel, waiting);
    act(() => view.select({ context: 'welcome' }));
    await waitFor(() => expect(text()).toContain('to:"ada@example.com"'));
    press(variablesHead);
    expect(text()).not.toContain('to:"ada@example.com"');
  });

  it('has no source of its own where the page holds an editor', async () => {
    const { view, sentOf } = paneled(panel, waiting, { local: false });
    act(() => view.select({ context: 'welcome' }));
    await waitFor(() => expect(text()).toContain('Variables of welcome'));
    expect(sentOf('source')).toEqual([]);
    expect(text()).not.toContain('Source, main.ista');
  });
});

describe('the debugger, by what holds a context up', () => {
  it('says a timer moved past while paused is due and held', () => {
    paneled(panel, dueHeld);
    expect(screen.getAllByRole('button').map(({ textContent }) => textContent)).toContainEqual(
      expect.stringMatching(timerDueHeld),
    );
  });

  it('says a wait is due by its own timer, never by another run`s at the same instant', () => {
    paneled(panel, [
      ...waiting,
      { kind: 'timer', timers: [{ of: { start: 'requestLeave#1' }, at: timerDue, due: true }] },
    ]);
    expect(text()).not.toContain('Due, held');
  });

  it('draws a context that panicked on its own as failed, the run going on', () => {
    const { view } = paneled(panel, contextFailed);
    expect(text()).toContain('welcomefailed');
    // The run is not over: its pace can still be switched, and nothing says it ended.
    expect(screen.getByRole('button', { name: everyAwait })).toBeDefined();
    expect(text()).not.toContain('The next start begins clean.');
    act(() => view.select({ context: 'welcome' }));
    expect(text()).toContain('Failed');
    expect(text()).toContain('Why it failed');
    expect(text()).toContain(contextError.message);
    expect(text()).toContain('welcomemain.ista:18');
  });
});

describe('the debugger, by a save made in a library', () => {
  it('marks its row as the library’s, and goes to its own place at a press', () => {
    const { view } = paneled(panel, waitingInLibrary);
    act(() => view.select({ context: 'welcome' }));
    const own = screen.getByRole('button', { name: ownSave });
    expect(own.textContent).not.toContain('library');
    const inside = screen.getByRole('button', { name: librarySave });
    expect(inside.textContent).toContain(`jobs.ista:3, ${KIT}`);
    fireEvent.click(inside);
    // The newest there is: the present, its context selected.
    expect(view.get().moments.at(-1)?.moment).toBe(savedInLibrary);
    expect(view.get()).toMatchObject({ position: undefined, selection: { context: 'welcome' } });
  });
});

describe('the debugger, by the values of a frame', () => {
  const decision = {
    kind: 'struct',
    type: 'Decision',
    fields: [
      { name: 'approved', value: true },
      { name: 'by', value: 'omid' },
      {
        name: 'note',
        value: { kind: 'none' },
      },
    ],
  };
  const frameOf = (variables: readonly unknown[]) => ({
    frame: welcomeFrame,
    function: '/pkg/main.welcome',
    whose: 'author',
    site: { function: '/pkg/main.welcome', module: '/pkg/main', line: 18, column: 3 },
    variables,
  });
  async function valued(variables: readonly unknown[]) {
    const { view } = paneled(panel, waiting, {
      answered: ({ kind }) =>
        kind === 'variables' ? { result: { step: 4, stack: [frameOf(variables)] } } : undefined,
    });
    act(() => view.select({ context: 'welcome' }));
    await waitFor(() => expect(text()).toContain('Variables of welcome'));
  }

  it('writes a struct on one row, and opens it into a row per field at a press', async () => {
    await valued([{ name: 'decision', value: decision }]);
    expect(text()).toContain('▸ decision:Decision{approved: true, by: "omid", note: none}');
    press(decisionRow);
    expect(text()).toContain('▾ decision:Decisionapproved:trueby:"omid"note:none');
    press(decisionRow);
    expect(text()).not.toContain('approved:true');
  });

  it('shows a name once where two variables of it hold the same, and both where they differ', async () => {
    await valued([
      { name: 'all', value: { kind: 'int', text: '3' } },
      { name: 'all', value: { kind: 'int', text: '3' } },
      { name: 'one', value: { kind: 'int', text: '1' } },
      { name: 'one', value: { kind: 'int', text: '2' } },
    ]);
    expect(text()).toContain('all:3one:1one:2');
  });
});

describe('the debugger, by the frames of a call stack', () => {
  it('lists a library frame by its name and whose it is, the caller under it, the values those of the nearest own frame', async () => {
    const own = {
      frame: welcomeFrame,
      function: '/pkg/main.welcome',
      whose: 'author',
      site: { function: '/pkg/main.welcome', module: '/pkg/main', line: 18, column: 3 },
      variables: [{ name: 'to', value: 'ada@example.com' }],
    };
    const library = {
      frame: 1,
      function: '/std/runtime.delegate',
      whose: 'std',
      site: undefined,
      variables: [],
    };
    const { view } = paneled(panel, waiting, {
      answered: ({ kind }) =>
        kind === 'variables' ? { result: { step: 4, stack: [library, own] } } : undefined,
    });
    act(() => view.select({ context: 'welcome' }));
    await waitFor(() => expect(text()).toContain('Variables of welcome'));
    expect(text()).toContain('to:"ada@example.com"');
    // The library's frame first, whose it is beside it, and the frame that called it kept under.
    expect(text()).toContain('delegatelibrary stdwelcomemain.ista:18');
    // A library frame has no line of its own to go to; the person's frame leads to its line.
    expect(screen.queryByRole('button', { name: libraryRow })).toBeNull();
    press(ownFrameRow);
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 18 });
  });
});

describe('the debugger, by what a start returned', () => {
  it('writes what a start returned as its record shows the value', () => {
    const { view } = paneled(panel, [
      ...ended.finished,
      {
        kind: 'start',
        name: 'main',
        function: keys.main,
        state: 'returned',
        waits: [],
        returned: null,
      },
    ]);
    act(() => view.select({ start: 'main' }));
    // `main` returns nothing: the unit is written `()`.
    expect(text()).toContain('returned:()');
  });
});
