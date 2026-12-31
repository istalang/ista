/**
 * When and where the leave desk's run did things (leave.test-kit.ts): its times, its lines, a trace
 * through them, and its moments in order, which the timeline, the position and the debugger's lists are read off.
 */

import type { Awaited, EventOf, TraceLine } from '@istalang/ista/playground';

export const module = '/pkg/main';
export const site = (line: number, function_ = '/pkg/main.welcome') => ({
  function: function_,
  module,
  line,
  column: 3,
  whose: 'author' as const,
});

/** A trace as a session tells one: the person's function, then the library's beneath it. */
export const traceAt = (function_: string, line: number): readonly TraceLine[] => [
  { kind: 'frame', site: site(line, `/pkg/main.${function_}`) },
  {
    kind: 'frame',
    site: { ...site(382, '/std/runtime._runJob'), module: '/std/runtime', whose: 'std' },
  },
];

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

/** How a stream stood by a moment of these fixtures: waiting on all of `on`, running on nothing. */
export const stoodOn = (on: readonly Awaited[], at?: Moment['site']): Moment['stood'] =>
  on.length === 0
    ? { state: 'running', waits: [] }
    : {
        state: 'waiting',
        waits: on.map((each) => ({ ...each, since: dawn, site: at, waypoint: undefined })),
      };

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
  stood: stoodOn([]),
  ...more,
});

const START = 'start:requestLeave#1';
const CONTEXT = 'context:welcome';
const stopped = { step: welcomeStop, site: site(welcomeLine) };
const onTimer = stoodOn([{ kind: 'timer', timer: 1, until: timerDue }], stopped.site);
const atRequest = site(requestLine, '/pkg/main.requestLeave');

/**
 * What happened so far, in order: the start began, its context began, ran to its timer and
 * saved, and the start stopped at the call it leaves to a person. The start has no record.
 */
export const history: readonly Moment[] = [
  moment(0, START, { kind: 'began' }),
  moment(1, CONTEXT, { kind: 'began' }),
  moment(2, CONTEXT, { kind: 'awaited' }, { ...stopped, stood: onTimer }),
  // A save leaves its stream as its stop did.
  moment(3, CONTEXT, { kind: 'saved' }, { ...stopped, stood: onTimer }),
  moment(
    4,
    START,
    { kind: 'awaited' },
    { site: atRequest, stood: stoodOn([{ kind: 'call', call: 1 }], atRequest) },
  ),
];
