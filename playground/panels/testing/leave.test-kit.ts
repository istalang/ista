/**
 * One program and its run, told as a session tells them, for the component tests of the frame
 * and its panels: a request for leave that asks a person to approve it, mails a note through a
 * stand-in and has a context wait three days. Each state the canvas draws is these events up to
 * a point, so a test forces its state by telling them.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import type { EventBody, EventOf } from '@istalang/ista/playground';
import { failureOf, successOf } from '@istalang/ista/playground';

const string = { kind: 'primitive', name: 'String' } as const;
const none = { kind: 'primitive', name: 'None' } as const;
const leave = { kind: 'named', name: '/pkg/main.Leave', arguments: [] } as const;
const result = { kind: 'named', name: '/std/prelude.Result', arguments: [string, string] } as const;

const leaveRef = { $ref: '#/$defs/~1pkg~1main.Leave' };
const resultRef = { $ref: '#/$defs/~1std~1prelude.Result<String, String>' };

const types = {
  '/pkg/main.Leave': {
    type: 'object',
    properties: { days: { type: 'integer' }, reason: { type: 'string' } },
    required: ['days', 'reason'],
  },
  '/std/prelude.Result<String, String>': {
    oneOf: [
      {
        type: 'object',
        properties: { _type: { const: 'Ok' }, value: { type: 'string' } },
        required: ['_type', 'value'],
      },
      {
        type: 'object',
        properties: { _type: { const: 'Err' }, error: { type: 'string' } },
        required: ['_type', 'error'],
      },
    ],
  },
};

export const keys = {
  main: '/pkg/main.main()',
  requestLeave: '/pkg/main.requestLeave(/pkg/main.Leave, String)',
  approve: '/pkg/hr.approve(/pkg/main.Leave)',
  send: '/pkg/mail.send(String, String)',
} as const;

const leaveInterface: ProgramInterface = {
  program: 'leave',
  packages: {},
  types: { read: types, write: types },
  starts: [
    {
      key: keys.main,
      mark: null,
      async: true,
      parameters: [],
      result: { type: none, schema: { type: 'null' } },
      location: 'main.ista:20:1',
    },
    {
      key: keys.requestLeave,
      mark: null,
      async: true,
      parameters: [
        { name: 'leave', type: leave, schema: leaveRef },
        { name: 'by', type: string, schema: { type: 'string' } },
      ],
      result: { type: string, schema: { type: 'string' } },
      location: 'main.ista:10:1',
    },
  ],
  externs: [
    {
      key: keys.approve,
      kind: 'fn',
      mark: null,
      async: true,
      module: '/pkg/hr',
      parameters: [{ name: 'leave', type: leave, schema: leaveRef }],
      result: { type: result, schema: resultRef },
      annotations: [],
      location: 'hr.ista:3:1',
    },
    {
      key: keys.send,
      kind: 'fn',
      mark: null,
      async: true,
      module: '/pkg/mail',
      parameters: [
        { name: 'to', type: string, schema: { type: 'string' } },
        { name: 'text', type: string, schema: { type: 'string' } },
      ],
      result: { type: none, schema: { type: 'null' } },
      annotations: [],
      location: 'mail.ista:3:1',
    },
  ],
  constants: {},
  annotations: {},
};

const module = '/pkg/main';
const site = (line: number, function_ = '/pkg/main.welcome') => ({
  function: function_,
  module,
  line,
  column: 3,
});

/** 2026-03-02 09:00 UTC, a Monday: where the run's clock starts. */
const dawn = Date.UTC(2026, 2, 2, 9, 0);
const minute = 60_000;
const day = 24 * 60 * minute;
/** When the context's timer is due. */
export const timerDue = dawn + 3 * day;

type Build = EventOf<'build'>;
const shown = (number: number): NonNullable<Build['taken']> => ({
  number,
  interface: leaveInterface,
  main: keys.main,
  files: [
    { path: 'main.ista', module, changed: false },
    { path: 'hr.ista', module: '/pkg/hr', changed: false },
  ],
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
    offered: undefined,
    latest: 0,
    stale: false,
    diagnostics: [],
  },
  neverWorked: {
    kind: 'build',
    taken: undefined,
    offered: undefined,
    latest: 1,
    stale: false,
    diagnostics: [broken],
  },
  ready: {
    kind: 'build',
    taken: shown(1),
    offered: undefined,
    latest: 1,
    stale: false,
    diagnostics: [],
  },
  behind: {
    kind: 'build',
    taken: shown(1),
    offered: undefined,
    latest: 2,
    stale: true,
    diagnostics: [broken],
  },
  offered: {
    kind: 'build',
    taken: shown(1),
    offered: shown(2),
    latest: 2,
    stale: false,
    diagnostics: [],
  },
} as const satisfies Record<string, Build>;

const mail: EventOf<'standIn'> = {
  kind: 'standIn',
  standIn: 'mail',
  host: '/pkg/mail',
  package: { name: 'acme-mail', version: '1.2.0' },
  summary: 'Keeps what was sent',
  panels: [{ id: 'outbox', title: 'Outbox', page: 'outbox.tsx' }],
  state: { sent: ['ada@example.com'] },
  needsPerson: false,
};

/** A build that works, a clock, a stand-in, and nothing run. */
export const ready: readonly EventBody[] = [
  builds.ready,
  { kind: 'run', run: 1, life: 'none', paused: false, build: 1 },
  { kind: 'clock', now: dawn },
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
  state,
  toAnswer: true,
  key: keys.approve,
  waits: true,
  arguments: '[{"days":3,"reason":"rest"}]',
  asked: dawn,
  host: '/pkg/hr',
  by: request,
  site: site(12, '/pkg/main.requestLeave'),
  ...more,
});

const mailed: EventOf<'call'> = {
  kind: 'call',
  call: 2,
  state: 'done',
  toAnswer: false,
  key: keys.send,
  waits: true,
  arguments: '["ada@example.com","Welcome"]',
  outcome: { kind: 'value', json: 'null' },
  asked: dawn,
  answered: dawn,
  answerer: { kind: 'standIn', host: '/pkg/mail', standIn: 'mail' },
  host: '/pkg/mail',
  by: { context: 'welcome' },
  site: site(17),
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
  { kind: 'save', context: 'welcome', at: dawn, site: site(17) },
  { kind: 'timer', timers: [{ ...timer, due: false }] },
  {
    kind: 'log',
    level: 'info',
    text: 'asked for approval',
    fields: '{"days":3}',
    by: request,
    at: dawn,
    site: site(12, '/pkg/main.requestLeave'),
  },
  {
    kind: 'log',
    level: 'warn',
    text: 'mail is slow',
    fields: '{}',
    by: { standIn: 'mail' },
    at: dawn,
    site: undefined,
  },
  { kind: 'record', stream: 'context:welcome', first: 0, last: 4, dropped: false },
  { kind: 'next', step: { kind: 'timer', timer }, held: [] },
];

/** Paused with the person's answer held: Forward lets it through. */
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

/** How a run is over, each from the run under way. */
export const ended = {
  stopped: [...waiting, over({ how: 'stopped' })],
  finished: [
    ...waiting,
    approved,
    requested({ state: 'finished', waits: [], result: '"declined"' }),
    welcome({ state: 'finished', waits: [], result: 'null' }),
    { kind: 'timer', timers: [] },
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
      error: { message: 'the office is closed', trace: 'at requestLeave (main.ista:12)' },
    }),
    over({ how: 'crashed', call: 1 }),
  ],
  panicked: [
    ...waiting,
    requested({
      state: 'failed',
      waits: [],
      error: { message: 'index 4 is out of range', trace: 'at requestLeave (main.ista:13)' },
    }),
    over({
      how: 'panicked',
      start: request.start,
      message: 'index 4 is out of range',
      trace: 'at requestLeave (main.ista:13)',
    }),
  ],
  failed: [...waiting, over({ how: 'failed', message: 'the runner was lost' })],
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
