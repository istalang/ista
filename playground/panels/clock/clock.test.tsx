/**
 * @vitest-environment happy-dom
 *
 * Clock over a scripted session: the time, the timers due next, and each way to move it.
 */

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { builds, dueHeld, ended, held, ready, waiting } from '../testing/leave.test-kit.ts';
import { dawn, timerDue } from '../testing/leave-history.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Clock } from './clock.tsx';
import { clockReport } from './timers-due.ts';

afterEach(cleanup);

const panel = { default: Clock, report: clockReport };
const text = () => document.body.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const lineOfWait = {
  function: '/pkg/main.welcome',
  module: '/pkg/main',
  line: 18,
  column: 3,
  whose: 'author' as const,
};
const amount = /amount/u;
const monthDayAndTime = /date and time/u;
/** The timers the last `timer` event of `events` told. */
const timersOf = (events: typeof waiting) =>
  events.flatMap((event) => (event.kind === 'timer' ? [event.timers] : [])).at(-1) ?? [];

const second = 1000;
const secondsShort = 2;
const minute = 60_000;
const hour = 60 * minute;
const typedMinutes = 90;
const wednesdayNoon = Date.parse('2026-03-04T12:30:00Z');

describe('Clock, by how the run stands', () => {
  it('has no time before the session told one', () => {
    paneled(panel, [builds.compiling]);
    expect(text()).toContain('No time yet');
  });

  it('shows the time and that nothing is due', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('Mon 2 Mar 2026, 09:00');
    expect(text()).toContain('Nothing is due');
    expect(report()?.count).toBe(0);
  });

  it('says when the clock started, however far it was moved since', () => {
    paneled(panel, dueHeld);
    expect(text()).toContain('Thu 5 Mar 2026, 09:01');
    expect(text()).toContain('Started Mon 2 Mar 2026, 09:00');
  });

  it('leads from a timer to the line that waits for it where no record told its making', () => {
    paneled(panel, waiting);
    expect(screen.getByRole('button', { name: 'main.ista:18' })).toBeTruthy();
    expect(text()).toContain('set Mon 2 Mar, 09:00');
  });
});

describe('Clock, by its timers', () => {
  it('leads from a timer to the line that made it, and says when, where the record told', () => {
    const made = { at: Date.parse('2026-03-02T09:10:00Z'), site: { ...lineOfWait, line: 16 } };
    // The wait on a timer says where it was made.
    const withMade = waiting.map((event) =>
      event.kind === 'context' && event.name === 'welcome'
        ? { ...event, waits: event.waits.map((wait) => ({ ...wait, set: made })) }
        : event,
    );
    paneled(panel, withMade);
    expect(screen.getByRole('button', { name: 'main.ista:16' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'main.ista:18' })).toBeNull();
    expect(text()).toContain('set Mon 2 Mar, 09:10');
  });

  it('lists the timer due next, how far it is and whose, and counts it', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('Thu 5 Mar, 09:00');
    expect(text()).toContain('In 3 days');
    expect(report()).toEqual({ count: 1, elsewhere: 0, attention: false });
  });

  it('paused, says that timers moved past are held', () => {
    paneled(panel, held);
    expect(text()).toContain(
      'Paused: timers you move past are due, and held until you step or play.',
    );
  });

  it('paused past a timer, says it is due and held, and no longer offers to move to it', () => {
    const { report } = paneled(panel, dueHeld);
    expect(text()).toContain('Due, held');
    expect(screen.queryByRole('button', { name: 'Move to it' })).toBeNull();
    expect(report()?.count).toBe(1);
  });

  it('after the run ended is read only, and says which timer never went off', () => {
    paneled(panel, ended.crashed);
    expect(text()).toContain('Never went off');
    expect(screen.queryByRole('button', { name: 'Move' })).toBeNull();
  });
});

describe('Clock, by two timers of one instant', () => {
  const madeLine = 16;
  const otherLine = 12;
  const otherTimer = 2;

  it('lists two timers of one instant as two, each leading to the line that made it', () => {
    const made = (line: number) => ({ at: dawn, site: { ...lineOfWait, line } });
    const [timer] = timersOf(waiting);
    const both = waiting.map((event) => {
      if (event.kind === 'context' && event.name === 'welcome') {
        const [wait] = event.waits;
        const other = { ...wait, timer: otherTimer, set: made(otherLine) };
        return { ...event, waits: [{ ...wait, set: made(madeLine) }, other] } as typeof event;
      }
      return event.kind === 'timer' && timer !== undefined
        ? { ...event, timers: [timer, { ...timer, timer: otherTimer }] }
        : event;
    });
    const { report } = paneled(panel, both);
    expect(screen.getByRole('button', { name: 'main.ista:16' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'main.ista:12' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Move to it' })).toHaveLength(2);
    expect(report()?.count).toBe(2);
  });
});

describe('Clock, by whether a timer is due', () => {
  it('says how far a timer seconds ahead is, as it offers to move to it', () => {
    // Paused two seconds short of the timer: not due, by its words and by its button alike.
    const short = { kind: 'clock', now: timerDue - secondsShort * second, started: dawn } as const;
    paneled(panel, [...waiting, short]);
    expect(text()).toContain('In 2 seconds');
    expect(text()).not.toContain('Due now');
    expect(screen.getByRole('button', { name: 'Move to it' })).toBeTruthy();
  });

  it('says a timer is due now at its time, and no longer offers to move to it', () => {
    const [timer] = timersOf(waiting);
    paneled(panel, [
      ...waiting,
      { kind: 'clock', now: timerDue, started: dawn },
      { kind: 'timer', timers: timer === undefined ? [] : [{ ...timer, due: true }] },
    ]);
    expect(text()).toContain('Due now');
    expect(screen.queryByRole('button', { name: 'Move to it' })).toBeNull();
  });
});

describe('Clock, by how it is moved', () => {
  it('moves forward by a step', () => {
    const { sentOf } = paneled(panel, ready);
    press('+1 hour');
    expect(sentOf('clock')).toEqual([{ kind: 'clock', move: { by: hour } }]);
  });

  it('moves forward by an amount typed, in its unit', () => {
    const { sentOf } = paneled(panel, ready);
    fireEvent.click(screen.getByRole('radio', { name: 'minutes' }));
    type(amount, String(typedMinutes));
    press('Move');
    expect(sentOf('clock')).toEqual([{ kind: 'clock', move: { by: typedMinutes * minute } }]);
  });

  it('goes to a date and time', () => {
    const { sentOf } = paneled(panel, ready);
    type(monthDayAndTime, '2026-03-04 12:30');
    press('Go');
    expect(sentOf('clock')).toEqual([{ kind: 'clock', move: { to: wednesdayNoon } }]);
  });

  it('moves to a timer', () => {
    const { sentOf } = paneled(panel, waiting);
    press('Move to it');
    expect(sentOf('clock')).toEqual([
      { kind: 'clock', move: { timer: { of: { context: 'welcome' }, at: timerDue } } },
    ]);
  });
});
