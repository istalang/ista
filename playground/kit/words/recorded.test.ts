/**
 * A value of the statement record in the page's words (docs/arch/playground.md, The record):
 * every kind the record shows, written as Ista writes it, with what the record left out said.
 */

import type { RecordedValue } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { recordedTree, recordedWords } from './recorded.ts';
import { dayAndTime } from './times.ts';
import { shortWords } from './written.ts';

const leave: RecordedValue = {
  kind: 'struct',
  type: 'Leave',
  fields: [
    { name: 'employee', value: 'ada' },
    { name: 'days', value: { kind: 'int', text: '3' } },
  ],
};

/** A `Time` as the record tells one: the std's struct of its milliseconds. */
const time: RecordedValue = {
  kind: 'struct',
  type: 'Time',
  fields: [
    { name: 'value', value: { kind: 'int', text: String(Date.parse('2026-12-29T10:00Z')) } },
  ],
};

describe('a recorded value', () => {
  it.each<[string, RecordedValue, string]>([
    ['the unit', null, '()'],
    ['a boolean', true, 'true'],
    ['a text', 'a "b"', '"a \\"b\\""'],
    ['a float with no fraction', 2, '2.0'],
    ['a float', 0.5, '0.5'],
    ['a float JSON has no number for', { kind: 'float', special: 'NaN' }, 'NaN'],
    [
      'a whole number past a JavaScript number',
      { kind: 'int', text: '9007199254740993' },
      '9007199254740993',
    ],
    ['a whole number cut', { kind: 'cutInt', negative: true, digits: 400 }, '-… (400 digits)'],
    ['a text cut', { kind: 'cutText', start: 'Dear', length: 9000 }, '"Dear…" (9000)'],
    ['a variable not set', { kind: 'absent' }, 'not set'],
    ['a part left out', { kind: 'cut' }, '…'],
    ['an array', { kind: 'array', items: ['a', 'b'], length: 2 }, '["a", "b"]'],
    ['an array shown in part', { kind: 'array', items: ['a'], length: 40 }, '["a", …]'],
    ['an empty map', { kind: 'map', entries: [], size: 0 }, '[:]'],
    ['a map shown in part', { kind: 'map', entries: [['a', true]], size: 3 }, '["a": true, …]'],
    ['a tuple', { kind: 'tuple', items: ['a', null] }, '("a", ())'],
    ['a struct, by its own name', leave, 'Leave{employee: "ada", days: 3}'],
    [
      'a struct no declaration names, as its literal is written',
      { kind: 'struct', type: '', fields: [{ name: 'id', value: { kind: 'int', text: '2' } }] },
      'struct{id: 2}',
    ],
    ['a time, as a date', time, '2026-12-29 10:00'],
    [
      'a time held in a struct',
      { kind: 'struct', type: 'Order', fields: [{ name: 'placedAt', value: time }] },
      'Order{placedAt: 2026-12-29 10:00}',
    ],
    ['a variant alone', { kind: 'variant', type: 'State', variant: 'Open', fields: [] }, 'Open'],
    [
      'a variant of one field',
      {
        kind: 'variant',
        type: 'Option<String>',
        variant: 'Some',
        fields: [{ name: '0', value: 'a' }],
      },
      'Some("a")',
    ],
    [
      'a variant of several',
      {
        kind: 'variant',
        type: 'Shape',
        variant: 'Box',
        fields: [
          { name: 'wide', value: 1.5 },
          { name: 'tall', value: 2 },
        ],
      },
      'Box(wide: 1.5, tall: 2.0)',
    ],
    ['a function', { kind: 'function', name: '/pkg/main.welcome' }, 'fn welcome'],
    [
      'a shared struct, as the struct it holds',
      { kind: 'shared', id: 4, type: 'Leave', value: leave },
      'Leave{employee: "ada", days: 3}',
    ],
    [
      'a struct of a library by its name alone, its own fields left out',
      {
        kind: 'shared',
        id: 5,
        type: 'Runtime',
        value: {
          kind: 'struct',
          type: 'Runtime',
          fields: [{ name: '_host', value: { kind: 'object', id: 2, type: undefined } }],
        },
      },
      'Runtime',
    ],
    ['an optional left empty', { kind: 'none' }, 'none'],
    ['a Decimal by its digits', { kind: 'decimal', text: '84.8' }, '84.8'],
    [
      'a handle to a context',
      { kind: 'instance', type: '/pkg/main.welcome', name: 'welcome' },
      'context welcome',
    ],
    ['an object of the host', { kind: 'object', id: 1, type: 'Outbox' }, 'Outbox'],
    ['a future of nothing known', { kind: 'future', id: 1, of: undefined }, 'a future'],
    [
      'a future of a timer, by when it is due',
      { kind: 'future', id: 1, of: { kind: 'timer', until: Date.UTC(2026, 11, 31, 10) } },
      `timer, due ${dayAndTime(Date.UTC(2026, 11, 31, 10))}`,
    ],
    [
      'a future of a call',
      { kind: 'future', id: 1, of: { kind: 'call', call: 7 } },
      'no answer yet',
    ],
    [
      'a future of a context',
      { kind: 'future', id: 1, of: { kind: 'instance', instance: 'welcome' } },
      'context welcome, no answer yet',
    ],
  ])('writes %s', (_kind, value, words) => {
    expect(recordedWords(value)).toBe(words);
  });

  it('says what a future is of in the words it is given, however deep the future is', () => {
    const held: RecordedValue = {
      kind: 'array',
      items: [{ kind: 'future', id: 1, of: { kind: 'call', call: 7 } }],
      length: 1,
    };
    expect(recordedWords(held, (of) => `the call numbered ${of?.call}`)).toBe(
      '[the call numbered 7]',
    );
  });
});

describe('a recorded value in a few words', () => {
  it('is a text bare, a number as it is, and a struct by the first field that has such words', () => {
    expect(shortWords(recordedTree('sara'))).toBe('sara');
    expect(shortWords(recordedTree({ kind: 'int', text: '42' }))).toBe('42');
    expect(shortWords(recordedTree(leave))).toBe('ada');
    expect(shortWords(recordedTree({ kind: 'tuple', items: [null, leave] }))).toBe('ada');
  });

  it('is nothing for what has no such words', () => {
    expect(shortWords(recordedTree(null))).toBeUndefined();
    expect(shortWords(recordedTree({ kind: 'future', id: 1, of: undefined }))).toBeUndefined();
  });
});
