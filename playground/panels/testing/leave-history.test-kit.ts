/**
 * When and where the leave desk's run did things (leave.test-kit.ts): its times, its lines, and
 * its moments in order, which the timeline, the position and the debugger's lists are read off.
 */

import type { EventOf } from '@istalang/ista/playground';

export const module = '/pkg/main';
export const site = (line: number, function_ = '/pkg/main.welcome') => ({
  function: function_,
  module,
  line,
  column: 3,
});

/** 2026-03-02 09:00 UTC, a Monday: where the run's clock starts. */
export const dawn = Date.UTC(2026, 2, 2, 9, 0);
const day = 24 * 60 * 60_000;
/** When the context's timer is due. */
export const timerDue = dawn + 3 * day;

/** The step of its record `welcome` stopped at: the statement that awaits its timer. */
export const welcomeStop = 4;
/** The lines the context and the start stopped at. */
const welcomeLine = 18;
const requestLine = 12;

type Moment = EventOf<'moment'>;

const moment = (
  number: number,
  stream: string,
  what: Moment['what'],
  more: Partial<Moment> = {},
): Moment => ({
  kind: 'moment',
  moment: number,
  stream,
  step: undefined,
  at: dawn,
  site: undefined,
  what,
  ...more,
});

const START = 'start:requestLeave#1';
const CONTEXT = 'context:welcome';
const stopped = { step: welcomeStop, site: site(welcomeLine) };

/**
 * What happened so far, in order: the start began, its context began, ran to its timer and
 * saved, and the start stopped at the call it leaves to a person. The start has no record.
 */
export const history: readonly Moment[] = [
  moment(0, START, { kind: 'began' }),
  moment(1, CONTEXT, { kind: 'began' }),
  moment(2, CONTEXT, { kind: 'awaited', on: [{ kind: 'timer', until: timerDue }] }, stopped),
  moment(3, CONTEXT, { kind: 'saved', awaited: undefined }, stopped),
  moment(
    4,
    START,
    { kind: 'awaited', on: [{ kind: 'call', call: 1 }] },
    { site: site(requestLine, '/pkg/main.requestLeave') },
  ),
];
