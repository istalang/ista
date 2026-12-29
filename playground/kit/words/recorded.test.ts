/**
 * A value of the statement record in the page's words (docs/work/playground/contracts.md §4):
 * every kind the record shows, written as Ista writes it, with what the record left out said.
 */

import type { RecordedValue } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { recordedWords } from './recorded.ts';

const leave: RecordedValue = {
  kind: 'struct',
  type: '/pkg/main.Leave',
  fields: [
    { name: 'employee', value: 'ada' },
    { name: 'days', value: { kind: 'int', text: '3' } },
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
      'a variant alone',
      { kind: 'variant', type: '/pkg/main.State', variant: 'Open', fields: [] },
      'Open',
    ],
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
        type: '/pkg/main.Shape',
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
      'a shared struct',
      { kind: 'shared', id: 4, type: '/pkg/main.Leave', value: leave },
      'shared Leave{employee: "ada", days: 3}',
    ],
    [
      'a handle to a context',
      { kind: 'instance', type: '/pkg/main.welcome', name: 'welcome' },
      'context welcome',
    ],
    ['an object of the host', { kind: 'object', id: 1, type: '/pkg/mail.Outbox' }, 'Outbox'],
    ['a future of nothing known', { kind: 'future', id: 1, of: undefined }, 'a future'],
    [
      'a future of a timer',
      { kind: 'future', id: 1, of: { kind: 'timer', until: 5 } },
      'future of a timer',
    ],
    [
      'a future of a call',
      { kind: 'future', id: 1, of: { kind: 'call', call: 7 } },
      'future of call 7',
    ],
    [
      'a future of a context',
      { kind: 'future', id: 1, of: { kind: 'instance', instance: 'welcome' } },
      'future of context welcome',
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
    expect(recordedWords(held, ({ call }) => `the call numbered ${call}`)).toBe(
      '[future of the call numbered 7]',
    );
  });
});
