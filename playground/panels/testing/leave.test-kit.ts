/**
 * One program and its run, told as a session tells them, for the component tests of the frame
 * and its panels: a request for leave that asks a person to approve it, mails a note through a
 * stand-in and has a context wait three days. Each state the canvas draws is these events up to
 * a point, so a test forces its state by telling them.
 */

import type { EventBody, EventOf, TraceLine } from '@istalang/ista/playground';
import { failureOf, successOf } from '@istalang/ista/playground';
import { dawn, history, module, site, timerDue } from './leave-history.test-kit.ts';
import { keys, leaveInterface } from './leave-interface.test-kit.ts';

const minute = 60_000;

type Build = EventOf<'build'>;
const project: NonNullable<Build['project']> = {
  entry: module,
  packages: leaveInterface.packages,
  files: [
    { path: 'main.ista', module, whose: 'author' },
    { path: 'hr.ista', module: '/pkg/hr', whose: 'author' },
  ],
};
const shown = (number: number): NonNullable<Build['taken']> => ({
  number,
  interface: leaveInterface,
  main: keys.main,
  files: project.files,
});

const broken: Build['diagnostics'][number] = {
  severity: 'error',
  message: 'Unknown name `aprove`',
  code: 2001,
  at: { module, path: 'main.ista', line: 12, column: 3, endLine: 12, endColumn: 9 },
};

export const builds = {
  compiling: {
    kind: 'build',
    taken: undefined,
    project: undefined,
    latest: 0,
    texts: 'ahead',
    changed: [],
    making: false,
    diagnostics: [],
  },
  neverWorked: {
    kind: 'build',
    taken: undefined,
    project,
    latest: 1,
    texts: 'failed',
    changed: [],
    making: false,
    diagnostics: [broken],
  },
  ready: {
    kind: 'build',
    taken: shown(1),
    project,
    latest: 1,
    texts: 'built',
    changed: [],
    making: false,
    diagnostics: [],
  },
  /** The code went on from the build in use, and the build of it failed. */
  failed: {
    kind: 'build',
    taken: shown(1),
    project,
    latest: 2,
    texts: 'failed',
    changed: ['main.ista'],
    making: false,
    diagnostics: [broken],
  },
  making: {
    kind: 'build',
    taken: shown(1),
    project,
    latest: 1,
    texts: 'ahead',
    changed: ['main.ista'],
    making: true,
    diagnostics: [],
  },
  /** The code went on from the build in use, and no build of it was asked for. */
  ahead: {
    kind: 'build',
    taken: shown(1),
    project,
    latest: 1,
    texts: 'ahead',
    changed: ['main.ista'],
    making: false,
    diagnostics: [],
  },
} as const satisfies Record<string, Build>;

const mail: EventOf<'standIn'> = {
  kind: 'standIn',
  standIn: 'mail',
  host: '/pkg/mail',
  package: { name: 'acme-mail', version: '1.2.0' },
  summary: 'Keeps what was sent',
  panels: [
    { id: 'outbox', title: 'Outbox', place: { at: 'side', icon: 'mail' }, page: 'outbox.tsx' },
  ],
  state: { sent: ['ada@example.com'] },
  where: { before: 0 },
  needsPerson: false,
};

/** A build that works, a clock, a stand-in, and nothing run. */
export const ready: readonly EventBody[] = [
  builds.ready,
  { kind: 'run', run: 1, life: 'none', paused: false, build: 1, leftToPerson: [keys.approve] },
  { kind: 'clock', now: dawn, started: dawn },
  mail,
];

const live = (paused: boolean): EventOf<'run'> => ({
  kind: 'run',
  run: 1,
  life: 'live',
  paused,
  build: 1,
});
const request = { start: 'requestLeave#1' } as const;

const approval = (
  state: EventOf<'call'>['state'],
  more: Partial<EventOf<'call'>> = {},
): EventOf<'call'> => ({
  kind: 'call',
  call: 1,
  order: 1,
  state,
  toAnswer: true,
  key: keys.approve,
  waits: true,
  arguments: '[{"days":3,"reason":"rest"}]',
  asked: dawn,
  askedWhere: { before: 0 },
  host: '/pkg/hr',
  by: request,
  site: site(12, '/pkg/main.requestLeave'),
  authorSite: site(12, '/pkg/main.requestLeave'),
  ...more,
});

const mailed: EventOf<'call'> = {
  kind: 'call',
  call: 2,
  order: 2,
  state: 'done',
  toAnswer: false,
  key: keys.send,
  waits: true,
  arguments: '["ada@example.com","Welcome"]',
  outcome: { kind: 'value', json: 'null' },
  asked: dawn,
  askedWhere: { before: 0 },
  answered: dawn,
  answerer: { kind: 'standIn', host: '/pkg/mail', standIn: 'mail' },
  host: '/pkg/mail',
  by: { context: 'welcome' },
  site: site(17),
  authorSite: site(17),
};

/** The frame `welcome` waits in, in its record. */
export const welcomeFrame = 0;

const welcome = (more: Partial<EventOf<'context'>> = {}): EventOf<'context'> => ({
  kind: 'context',
  name: 'welcome',
  parent: request,
  function: '/pkg/main.welcome',
  input: 'ada@example.com',
  state: 'waiting',
  waits: [
    {
      kind: 'timer',
      timer: 1,
      since: dawn,
      until: timerDue,
      site: site(18),
      waypoint: undefined,
      frame: welcomeFrame,
    },
  ],
  ...more,
});

const requested = (more: Partial<EventOf<'start'>> = {}): EventOf<'start'> => ({
  kind: 'start',
  name: request.start,
  function: keys.requestLeave,
  isMain: false,
  state: 'waiting',
  waits: [
    {
      kind: 'call',
      since: dawn,
      call: 1,
      site: site(12, '/pkg/main.requestLeave'),
      waypoint: undefined,
    },
  ],
  ...more,
});

const timer = { of: { context: 'welcome' }, at: timerDue } as const;

/**
 * The run under way: `requestLeave` waits for a person to approve, its context `welcome` mailed
 * a note, saved, and waits three days. Playing: the clock stays until the person answered.
 */
export const waiting: readonly EventBody[] = [
  ...ready,
  live(false),
  requested(),
  approval('open'),
  welcome(),
  mailed,
  ...history,
  {
    kind: 'log',
    order: 3,
    level: 'info',
    text: 'asked for approval',
    fields: '{"days":3}',
    by: request,
    at: dawn,
    where: { before: 0 },
    site: site(12, '/pkg/main.requestLeave'),
  },
  {
    kind: 'log',
    order: 4,
    level: 'warn',
    text: 'mail is slow',
    fields: '{}',
    by: { standIn: 'mail' },
    at: dawn,
    where: { before: 0 },
    site: undefined,
  },
  { kind: 'record', stream: 'context:welcome', first: 0, last: 4, authorsFrom: 0, othersFrom: 0 },
  { kind: 'next', step: { kind: 'timer', timer }, held: [] },
];

/** Paused with the person's answer held: a step lets it through. */
export const held: readonly EventBody[] = [
  ...waiting,
  live(true),
  approval('held', {
    outcome: { kind: 'value', json: JSON.stringify(successOf('ok')) },
    answerer: { kind: 'person' },
  }),
  { kind: 'next', step: { kind: 'answer', call: 1 }, held: [1] },
];

const over = (end: NonNullable<EventOf<'run'>['end']>): EventOf<'run'> => ({
  ...live(false),
  life: 'ended',
  end,
});

const approved = approval('done', {
  outcome: { kind: 'value', json: JSON.stringify(failureOf('too long')) },
  answered: dawn + minute,
  answerer: { kind: 'person' },
});

/** A line that has not reached an await: the runner has answered no ping for some seconds. */
/** When the runner of `busy` stopped answering, in the real time. */
export const busySince = dawn + minute;

export const busy: readonly EventBody[] = [...waiting, { ...live(false), busySince }];

/** Paused, the clock moved past the context's timer: it is due, and held until a step lets it through. */
export const dueHeld: readonly EventBody[] = [
  ...waiting,
  live(true),
  { kind: 'clock', now: timerDue + minute, started: dawn },
  { kind: 'next', step: { kind: 'timer', timer }, held: [] },
];

/** A run with nothing for the person to answer, whose stand-in says it leaves the next to them. */
export const leftToPerson: readonly EventBody[] = [
  ...ready,
  live(false),
  { ...mail, needsPerson: true },
];

/** What the context panicked with, on its own. */
/** A trace as a session tells one: the person's function, then the library's beneath it. */
const traceAt = (function_: string, line: number): readonly TraceLine[] => [
  { kind: 'frame', site: site(line, `/pkg/main.${function_}`) },
  {
    kind: 'frame',
    site: { ...site(382, '/std/runtime._runJob'), module: '/std/runtime', whose: 'std' },
  },
];

export const contextError = { message: 'no such address', trace: traceAt('welcome', 18) };

/** A context that panicked on its own: nothing awaits it, so the run goes on. */
export const contextFailed: readonly EventBody[] = [
  ...waiting,
  welcome({ state: 'failed', waits: [], error: contextError }),
  { kind: 'next', step: undefined, held: [] },
];

/** The context returned while what started it still waits. */
export const contextReturned: readonly EventBody[] = [
  ...waiting,
  welcome({ state: 'returned', waits: [], returned: null }),
  { kind: 'next', step: undefined, held: [] },
];

/** The program's `main` under way, beside the rest. */
export const mainRunning: readonly EventBody[] = [
  ...waiting,
  { kind: 'start', name: 'main', function: keys.main, isMain: true, state: 'waiting', waits: [] },
];

/** A call nothing answers whose type is no `Result`: left for the person, with no failure to expect. */
export const mailLeft: readonly EventBody[] = [
  ...waiting,
  {
    kind: 'call',
    call: 3,
    order: 5,
    state: 'open',
    toAnswer: true,
    key: keys.send,
    waits: true,
    arguments: '["ada@example.com","Welcome"]',
    asked: dawn,
    askedWhere: { before: 0 },
    host: undefined,
    by: { context: 'welcome' },
    site: site(17),
    authorSite: site(17),
  },
];

/** The call left for the person as the session tells it once its run ended: never answered. */
const neverAnswered = approval('unanswered', { endedWhere: { before: 5 } });

/** How a run is over, each from the run under way. */
export const ended = {
  stopped: [...waiting, neverAnswered, over({ how: 'stopped' })],
  finished: [
    ...waiting,
    approved,
    requested({ state: 'returned', waits: [], returned: 'declined' }),
    welcome({ state: 'returned', waits: [], returned: null }),
    { kind: 'next', step: undefined, held: [] },
    over({ how: 'finished' }),
  ],
  crashed: [
    ...waiting,
    approval('done', {
      outcome: { kind: 'crash', message: 'the office is closed' },
      answered: dawn + minute,
      answerer: { kind: 'person' },
    }),
    requested({
      state: 'failed',
      waits: [],
      error: { message: 'the office is closed', trace: traceAt('requestLeave', 12) },
    }),
    over({ how: 'crashed', call: 1 }),
  ],
  panicked: [
    ...waiting,
    requested({
      state: 'failed',
      waits: [],
      error: { message: 'index 4 is out of range', trace: traceAt('requestLeave', 13) },
    }),
    neverAnswered,
    over({
      how: 'panicked',
      start: request.start,
      message: 'index 4 is out of range',
    }),
  ],
  failed: [...waiting, neverAnswered, over({ how: 'failed', message: 'the runner was lost' })],
} as const satisfies Record<NonNullable<EventOf<'run'>['end']>['how'], readonly EventBody[]>;

/** A start refused: a stand-in failed to start, and nothing was started. */
export const refused: readonly EventBody[] = [
  ...ready,
  {
    kind: 'run',
    run: 1,
    life: 'none',
    paused: false,
    build: 1,
    refused: { unanswered: [], refusals: ['The stand-in mail failed to start: no outbox.'] },
  },
];
