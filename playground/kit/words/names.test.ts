/** What ran, named as the canvas names it: a start by its function and number, a context by its function and input. */

import type { EventOf, RecordedValue } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { contextOwnName, contextWords, type Ran, ranWords, startWords } from './names.ts';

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

describe('a context', () => {
  it.each<[string, Partial<Context>, string]>([
    ['its function and a struct input by its first field', { input: sara }, 'requestLeave, sara'],
    [
      'its function and a text input bare',
      { input: 'ada@example.com' },
      'requestLeave, ada@example.com',
    ],
    ['its function alone with no input', {}, 'requestLeave'],
    ['its function alone where its input has no short words', { input: null }, 'requestLeave'],
    [
      'a long input cut',
      { input: 'a customer whose name goes on and on' },
      'requestLeave, a customer whose name go…',
    ],
  ])('is named by %s', (_, more, words) => {
    expect(contextWords(context(more))).toBe(words);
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
    expect(contextOwnName(context({ input: sara }), held)).toBe('leave-sara');
    expect(contextOwnName(unnamed, held)).toBeUndefined();
  });

  it('has its function and its number beside where a start of the page made it, which no program named', () => {
    const started = [
      context({ name: 'key#2', parent: undefined, startedBy: 'person', input: sara }),
      context({ name: 'key#3', parent: undefined, startedBy: { standIn: 'hr' }, input: sara }),
    ];
    const contexts = new Map(
      [context({ name: 'leave-sara' }), ...started].map((each) => [each.name, each]),
    );
    expect(started.map((each) => contextWords(each))).toEqual([
      'requestLeave, sara',
      'requestLeave, sara',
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
