/**
 * @vitest-environment happy-dom
 *
 * Starting a function from the top bar, over a scripted session (the canvas, Run menu): what the
 * arrow lists and when it opens, the dialog of a function's inputs, and what its Start sends.
 */

import type { EventBody, EventOf } from '@istalang/ista/playground';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { builds, ended, ready, refused, waiting } from '../../../panels/testing/leave.test-kit.ts';
import { keys } from '../../../panels/testing/leave-interface.test-kit.ts';
import { framed } from '../../framed.test-kit.tsx';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const ARROW = 'Start a function';
const pingKey = '/pkg/main.ping()';
const days = /^days/u;
const reason = /^reason/u;
const by = /^by/u;

type Starts = NonNullable<EventOf<'build'>['taken']>['interface']['starts'];

/** The ready page with the program's functions as `change` makes them; `main` gone with `hasMain` false. */
function withStarts(change: (starts: Starts) => Starts, hasMain = true): readonly EventBody[] {
  const { taken } = builds.ready;
  const described = { ...taken.interface, starts: change(taken.interface.starts) };
  const main = hasMain ? taken.main : undefined;
  return [{ ...builds.ready, taken: { ...taken, main, interface: described } }, ...ready.slice(1)];
}

/** A function of the program's own that takes nothing. */
const withPing = withStarts((starts) => [
  ...starts,
  { ...(starts[0] as Starts[number]), key: pingKey, name: 'ping' },
]);

const arrow = () => screen.getByRole('button', { name: ARROW });
const listed = () => screen.queryAllByRole('menuitem').map(({ textContent }) => textContent);
const dialog = () => screen.queryByRole('dialog');
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
/** Enter in the field `label`: what the browser makes of it, its form submitted from there. */
const enter = (label: RegExp) => fireEvent.submit(screen.getByLabelText(label));
const press = (name: string) =>
  fireEvent.click(within(dialog() as HTMLElement).getByRole('button', { name }));

/** Opens the list and presses the function `name`: its dialog is asked for. */
function ask(name: string): void {
  fireEvent.click(arrow());
  fireEvent.click(screen.getByRole('menuitem', { name: (words) => words.startsWith(name) }));
}

describe('the arrow joined to the top button', () => {
  it('lists every function but main, each with its inputs as it declares them', () => {
    framed(withPing);
    fireEvent.click(arrow());
    expect(listed()).toEqual(['requestLeave(leave: Leave, by: String)', 'ping()']);
  });

  it('shuts its list at Escape, with nothing asked for', async () => {
    const script = framed(ready);
    fireEvent.click(arrow());
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(dialog()).toBeNull();
    expect(script.sentOf('start')).toEqual([]);
  });

  it.each([
    ['dimmed while the code is not built', [...ready, builds.ahead], true],
    ['dimmed while a build is being made', [...ready, builds.making], true],
    ['dimmed while no build has worked', [builds.neverWorked], true],
    ['dimmed while nothing can start', refused, true],
    ['open beside Run main', ready, false],
    ['open beside Stop, whatever the code became', [...waiting, builds.ahead], false],
    ['open once the run is over', ended.finished, false],
  ])('is %s', (_how, events, isDimmed) => {
    framed(events);
    expect(arrow()).toHaveProperty('disabled', isDimmed);
  });

  it('is dimmed where main is all the program has', () => {
    framed(withStarts((starts) => starts.filter(({ key }) => key === keys.main)));
    expect(arrow()).toHaveProperty('disabled', true);
  });

  it('stands alone, saying what it opens, where the program has no main', () => {
    framed(withStarts((starts) => starts.filter(({ key }) => key !== keys.main), false));
    expect(screen.queryByRole('button', { name: 'Run main' })).toBeNull();
    expect(arrow().textContent).toBe(ARROW);
    fireEvent.click(arrow());
    expect(listed()).toEqual(['requestLeave(leave: Leave, by: String)']);
  });
});

describe('the dialog of a function to start', () => {
  it('names the function with its inputs, and asks for each, a struct by its fields', () => {
    framed(ready);
    ask('requestLeave');
    const shown = dialog() as HTMLElement;
    expect(shown.textContent).toContain('requestLeave(leave: Leave, by: String)');
    expect(within(shown).getByLabelText(days)).toBeDefined();
    expect(within(shown).getByLabelText(reason)).toBeDefined();
    expect(within(shown).getByLabelText(by)).toBeDefined();
    expect(within(shown).getByRole('button', { name: 'Cancel' })).toBeDefined();
    expect(within(shown).getByRole('button', { name: 'Start' })).toBeDefined();
  });

  it('starts the function with the inputs typed, each of its type, and shuts', async () => {
    const script = framed(ready);
    ask('requestLeave');
    type(days, '3');
    type(reason, 'rest');
    type(by, 'omid');
    press('Start');
    expect(script.sentOf('start')).toEqual([
      {
        kind: 'start',
        function: keys.requestLeave,
        arguments: '[{"days":3,"reason":"rest"},"omid"]',
      },
    ]);
    await waitFor(() => expect(dialog()).toBeNull());
  });

  it('starts nothing while an input is missing, says which beside its field, and stays', () => {
    const script = framed(ready);
    ask('requestLeave');
    press('Start');
    expect(script.sentOf('start')).toEqual([]);
    expect((dialog() as HTMLElement).textContent).toContain('An Int, like 3');
  });

  it('says a refusal in the dialog, which stays with what was typed', async () => {
    framed(withPing, undefined, undefined, () => ({ refused: 'ping takes one argument' }));
    ask('ping');
    press('Start');
    await waitFor(() =>
      expect((dialog() as HTMLElement).textContent).toContain('ping takes one argument'),
    );
  });
});

describe('the dialog, at Enter in a field', () => {
  it('starts at Enter in a field as at Start, and shuts', async () => {
    const script = framed(ready);
    ask('requestLeave');
    type(days, '3');
    type(reason, 'rest');
    type(by, 'omid');
    enter(by);
    expect(script.sentOf('start')).toHaveLength(1);
    await waitFor(() => expect(dialog()).toBeNull());
  });

  it('starts nothing at Enter while an input is missing, and stays with which said', () => {
    const script = framed(ready);
    ask('requestLeave');
    enter(by);
    expect(script.sentOf('start')).toEqual([]);
    expect((dialog() as HTMLElement).textContent).toContain('An Int, like 3');
  });
});

describe('the dialog, as the page moves on under it', () => {
  it('starts nothing from code no longer built: Start is dimmed as the arrow is', () => {
    const script = framed(ready);
    ask('requestLeave');
    script.tell(builds.ahead);
    expect(arrow()).toHaveProperty('disabled', true);
    expect(within(dialog() as HTMLElement).getByRole('button', { name: 'Start' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('forgets a function the build no longer has: a later build with it opens nothing', async () => {
    const script = framed(withPing);
    ask('ping');
    script.tell(ready[0] as EventBody);
    await waitFor(() => expect(dialog()).toBeNull());
    script.tell(withPing[0] as EventBody);
    await waitFor(() => expect(arrow()).toHaveProperty('disabled', false));
    expect(dialog()).toBeNull();
  });

  it('draws Cancel before Start, as Tab goes', () => {
    framed(ready);
    ask('requestLeave');
    const names = within(dialog() as HTMLElement)
      .getAllByRole('button')
      .map(({ textContent }) => textContent);
    expect(names.indexOf('Cancel')).toBeLessThan(names.indexOf('Start'));
    expect(names.indexOf('Cancel')).toBeGreaterThan(-1);
  });
});

describe('the dialog, shut without starting', () => {
  it.each([
    ['Cancel', () => press('Cancel')],
    ['its cross', () => press('Close')],
    ['Escape', () => fireEvent.keyDown(dialog() as HTMLElement, { key: 'Escape' })],
  ])(
    'shuts at %s without starting, what was typed still there the next time',
    async (_how, shut) => {
      const script = framed(ready);
      ask('requestLeave');
      type(by, 'omid');
      shut();
      await waitFor(() => expect(dialog()).toBeNull());
      expect(script.sentOf('start')).toEqual([]);
      ask('requestLeave');
      expect(screen.getByLabelText(by)).toHaveProperty('value', 'omid');
    },
  );
});

describe('the dialog, by what is started', () => {
  it('says a function takes no parameters, and starts it at Start', () => {
    const script = framed(withPing);
    ask('ping');
    expect((dialog() as HTMLElement).textContent).toContain('No parameters');
    press('Start');
    expect(script.sentOf('start')).toEqual([{ kind: 'start', function: pingKey, arguments: '[]' }]);
  });

  it('starts a function beside a run that lives, which it joins', () => {
    const script = framed(waiting);
    ask('requestLeave');
    type(days, '1');
    type(reason, 'rest');
    type(by, 'omid');
    press('Start');
    expect(script.sentOf('start')).toHaveLength(1);
    expect(script.sentOf('stop')).toEqual([]);
  });

  it('asks for the inputs of a main that takes some, at Run main', () => {
    const script = framed(
      withStarts((starts) =>
        starts.map((start) =>
          start.key === keys.main
            ? { ...start, parameters: (starts[1] as Starts[number]).parameters }
            : start,
        ),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Run main' }));
    expect(script.sentOf('start')).toEqual([]);
    expect((dialog() as HTMLElement).textContent).toContain('main(leave: Leave, by: String)');
  });
});
