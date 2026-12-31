/**
 * @vitest-environment happy-dom
 *
 * The clock's menu, on the timeline over a scripted session: what each of its items sends, when
 * it can be opened, what it says of a time mistyped, and what leads to it from elsewhere.
 */

import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ended, ready, waiting } from '../../../panels/testing/leave.test-kit.ts';
import { timerDue } from '../../../panels/testing/leave-history.test-kit.ts';
import { button, framed, showSide, timeline } from '../../framed.test-kit.tsx';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const MENU = 'Move the clock';
const hour = 3_600_000;
const day = 86_400_000;
const week = 604_800_000;
const typed = '2099-01-04 09:00';
const typedTime = new Date('2099-01-04T09:00').getTime();
const cutAt = new Date('2026-03-09T09:00').getTime();
const whoseAndWhen = /welcome.*, \d\d:\d\d$/u;
const nextDue = /^Next due/u;
const timerWait = /^timer/u;

const menu = () => screen.queryByRole('dialog', { name: MENU });
const opened = () => {
  fireEvent.click(button(MENU));
  return within(screen.getByRole('dialog', { name: MENU }));
};
const goTo = (text: string) => {
  const field = opened().getByRole('textbox', { name: 'Go to' });
  fireEvent.change(field, { target: { value: text } });
  fireEvent.submit(field);
};

describe("the clock's menu, by what an item sends", () => {
  it.each([
    ['+1 hour', { by: hour }],
    ['+1 day', { by: day }],
    ['+1 week', { by: week }],
  ] as const)('moves the clock forward at %s, and shuts', async (title, move) => {
    const script = framed(waiting);
    fireEvent.click(opened().getByRole('button', { name: title }));
    expect(script.sentOf('clock')).toEqual([{ kind: 'clock', move }]);
    await waitFor(() => expect(menu()).toBeNull());
  });

  it('moves to the first timer still ahead at Next due, naming whose it is and when', () => {
    const script = framed(waiting);
    const next = opened().getByRole('button', { name: nextDue });
    expect(next.textContent).toMatch(whoseAndWhen);
    fireEvent.click(next);
    expect(script.sentOf('clock')).toEqual([
      { kind: 'clock', move: { timer: { of: { context: 'welcome' }, at: timerDue } } },
    ]);
  });

  it('goes to a time typed, at Enter', () => {
    const script = framed(waiting);
    goTo(typed);
    expect(script.sentOf('clock')).toEqual([{ kind: 'clock', move: { to: typedTime } }]);
  });

  it('moves the clock of the present from a place gone by, which the page then leaves', async () => {
    const script = framed(waiting);
    script.view.look({ run: script.view.get().run?.run ?? 0, moment: 0 });
    await waitFor(() => expect(script.view.get().position).toBeDefined());
    fireEvent.click(opened().getByRole('button', { name: '+1 hour' }));
    expect(script.sentOf('clock')).toHaveLength(1);
    await waitFor(() => expect(script.view.get().position).toBeUndefined());
  });
});

describe("the clock's menu, by what it refuses", () => {
  it.each([
    ['no time', 'next week', 'Like 2027-01-04 09:00'],
    ['a time before the clock', '2001-01-01 09:00', 'Time only moves forward'],
  ])(
    'says beside the field that what is typed is %s, and sends nothing',
    (_, mistyped, problem) => {
      const script = framed(waiting);
      goTo(mistyped);
      expect(menu()?.textContent).toContain(problem);
      expect(script.sentOf('clock')).toEqual([]);
    },
  );

  it('has no Next due where no timer is ahead', () => {
    framed(ready);
    // Before a first start the clock tells a time, and nothing waits for one.
    expect(opened().queryByRole('button', { name: nextDue })).toBeNull();
  });

  it('cannot be opened once the run is over: nothing moves a clock no program reads', () => {
    framed(ended.finished);
    expect(button(MENU)).toHaveProperty('disabled', true);
  });
});

describe("the clock's menu, from elsewhere on the page", () => {
  it('is opened by a wait on a timer, in the debugger', async () => {
    framed(waiting);
    const debug = showSide('Debugger');
    expect(menu()).toBeNull();
    fireEvent.click(within(debug).getByRole('button', { name: timerWait }));
    await waitFor(() => expect(menu()).not.toBeNull());
  });
});

describe('a move of the clock a breakpoint ended', () => {
  it('is said on the timeline while the run stands there, with where the move was going', () => {
    const script = framed(waiting);
    script.tell({ kind: 'hit', place: { moment: 1 }, hits: 1, missed: false, cutMove: cutAt });
    expect(timeline().textContent).toContain(
      "The clock's move to Mon 9 Mar, 09:00 ended at the breakpoint.",
    );
    // It goes on: the stop it was said at is over.
    script.tell({ kind: 'hit', place: undefined, hits: 1, missed: false, cutMove: undefined });
    expect(timeline().textContent).not.toContain("The clock's move");
  });
});
