/** What ran, named as the canvas names it: a start by its function and number, a context by the call it runs. */

import type { EventOf, RecordedValue } from '@istalang/ista/playground';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  contextOwnName,
  contextWords,
  givenLength,
  type Ran,
  ranWords,
  runsWhole,
  startWords,
} from './names.ts';

const start = (name: string, called: string): EventOf<'start'> => ({
  kind: 'start',
  name,
  function: called,
  isMain: called === '/pkg/main.main',
  state: 'waiting',
  waits: [],
});

type Context = EventOf<'context'>;

const unnamed: Context = {
  kind: 'context',
  name: 'leave-sara',
  parent: { start: 'main' },
  state: 'waiting',
  waits: [],
};

/** A context whose block calls `requestLeave`, with `input` where it has one. */
const context = (more: Partial<Context> = {}): Context => ({
  ...unnamed,
  function: '/pkg/main.requestLeave',
  ...more,
});

const request = '/pkg/main.requestLeave';
// The session numbers every start of a run together: the names are its own, never shown.
const begun = [
  start('main', '/pkg/main.main'),
  start('requestLeave#2', request),
  start('audit#3', '/pkg/main.audit'),
  start('requestLeave#4', request),
];
const held: Ran = {
  starts: new Map(begun.map((each) => [each.name, each])),
  contexts: new Map([['leave-sara', context()]]),
};

const sara: RecordedValue = {
  kind: 'struct',
  type: 'LeaveRequest',
  fields: [
    { name: 'employee', value: 'sara' },
    { name: 'days', value: { kind: 'int', text: '3' } },
  ],
};

describe('a start', () => {
  it('is main by its name alone', () => {
    expect(ranWords({ start: 'main' }, held)).toBe('main');
  });

  it('is numbered among the starts of its own function, from 1', () => {
    expect(begun.map((each) => startWords(each, held))).toEqual([
      'main',
      'requestLeave 1',
      'audit 1',
      'requestLeave 2',
    ]);
  });

  it('is its bare name where the page holds nothing of it', () => {
    expect(ranWords({ start: 'gone#9' }, held)).toBe('gone#9');
  });
});

const long = 'a customer whose name goes on and on';
const days: RecordedValue = { kind: 'int', text: '3' };

describe('a context', () => {
  it.each<[string, Partial<Context>, string]>([
    [
      'the call it is: its function and what it was given, as values are written',
      { inputs: ['ada@example.com'] },
      'requestLeave("ada@example.com")',
    ],
    ['every input in order', { inputs: ['2.4', days] }, 'requestLeave("2.4", 3)'],
    ['a call given nothing', { inputs: [] }, 'requestLeave()'],
    ['its function alone where what it was given is not told', {}, 'requestLeave'],
    ['an input too long either way as "..."', { inputs: [long] }, 'requestLeave(...)'],
    [
      'the inputs that fit beside one that does not',
      { inputs: [long, days] },
      'requestLeave(..., 3)',
    ],
    [
      'an input too long whole by the few words the page has for it',
      { inputs: [sara] },
      'requestLeave(sara)',
    ],
    [
      'one with no such words as "..."',
      { inputs: [{ kind: 'array', items: [long, long], length: 2 }] },
      'requestLeave(...)',
    ],
  ])('is named by %s', (_, more, words) => {
    expect(contextWords(context(more))).toBe(words);
  });

  it('has a name no longer than its bound, its function never cut, whatever it was given', () => {
    const input = fc.oneof(
      fc.string(),
      fc.integer().map((value): RecordedValue => ({ kind: 'int', text: String(value) })),
      fc.constant(sara),
    );
    fc.assert(
      fc.property(fc.array(input, { maxLength: 12 }), (inputs) => {
        const words = contextWords(context({ inputs }));
        expect(words.startsWith('requestLeave(')).toBe(true);
        expect(words.endsWith(')')).toBe(true);
        expect(words.length).toBeLessThanOrEqual('requestLeave()'.length + givenLength);
        // The whole call says every input, whatever its length.
        expect(runsWhole(context({ inputs }))?.length).toBeGreaterThanOrEqual(words.length);
      }),
    );
  });

  it('names its jobs too: a job is its context, whichever attempt of it', () => {
    const job = { job: { context: 'leave-sara', number: 0, attempt: 1 } };
    expect(ranWords(job, held)).toBe(ranWords({ context: 'leave-sara' }, held));
    expect(ranWords(job, held)).toBe('requestLeave');
  });

  it('is named as its program named it where no function is known of it', () => {
    expect(contextWords(unnamed)).toBe('leave-sara');
  });

  it('has the name its program gave it beside, where its words are not that name', () => {
    expect(contextOwnName(context({ inputs: [sara] }), held)).toBe('leave-sara');
    expect(contextOwnName(unnamed, held)).toBeUndefined();
  });

  it('has its function and its number beside where a start of the page made it, which no program named', () => {
    const started = [
      context({ name: 'key#2', parent: undefined, startedBy: 'person', inputs: ['sara'] }),
      context({ name: 'key#3', parent: undefined, startedBy: { standIn: 'hr' }, inputs: ['sara'] }),
    ];
    const contexts = new Map(
      [context({ name: 'leave-sara' }), ...started].map((each) => [each.name, each]),
    );
    expect(started.map((each) => contextWords(each))).toEqual([
      'requestLeave("sara")',
      'requestLeave("sara")',
    ]);
    expect(started.map((each) => contextOwnName(each, { contexts }))).toEqual([
      'requestLeave 1',
      'requestLeave 2',
    ]);
  });

  it('has the name its program gave it where nothing is told to have made it', () => {
    const rooted = context({ name: 'leave-root', parent: undefined });
    expect(contextOwnName(rooted, { contexts: new Map([[rooted.name, rooted]]) })).toBe(
      'leave-root',
    );
  });
});
