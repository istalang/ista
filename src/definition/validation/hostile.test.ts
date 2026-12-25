/**
 * A hostile Definition at load: each kind of reference out of range wherever code, a dictionary,
 * a start or the purpose holds one, each issue naming its place in the words it always had, and a
 * value nested past any host stack still read to its bottom.
 */

import { describe, expect, it } from 'vitest';
import { codeEntry, keyedByPlace, programOf } from '../definition.test-kit.ts';
import type { Instruction } from '../instructions/instruction.ts';
import type { Definition } from '../tables/index.ts';
import type { Value } from '../values/values.ts';
import { validationIssues } from './index.ts';

const unit = { kind: 'primitive', name: 'Unit' } as const;
const returning: Instruction = { kind: 'return', value: 0, releasing: [] };
const running = (...instructions: readonly Instruction[]) =>
  codeEntry([{ type: unit, borrowed: false }], [...instructions, returning]);
const entry = running({ kind: 'constant', dst: 0, constant: 0 });
const valid = programOf([entry]);
const missing = { kind: 'entry', function: 9 } as const;
const unlisted = { kind: 'instance', dictionary: 9 } as const;

/** `valid` with its one entry running `first`. */
const doing = (first: Instruction) => programOf([running(first)]);

/** `valid` with one dictionary of its entry holding `items`. */
const holding = (items: Definition['dictionaries'][number]['items']) =>
  keyedByPlace({ ...valid, dictionaries: [{ function: 0, items }] });

const startingAt = (target: typeof missing | typeof unlisted): Definition => ({
  ...valid,
  starts: [{ key: 'main', function: 0, target, runs: 'run' }],
});

describe('validation of a hostile Definition', () => {
  it.each<[string, Definition, string]>([
    [
      "code's constant",
      doing({ kind: 'constant', dst: 0, constant: 9 }),
      'function 0 (main.f) at 0 (constant): constant 9 is outside',
    ],
    [
      "code's callee",
      doing({ kind: 'call', dst: 0, callee: missing, arguments: [] }),
      'function 0 (main.f) at 0 (call): function 9 is outside',
    ],
    [
      "code's dictionary",
      doing({ kind: 'call', dst: 0, callee: unlisted, arguments: [] }),
      'function 0 (main.f) at 0 (call): dictionary 9 is outside',
    ],
    [
      "code's label",
      doing({ kind: 'jump', target: 9 }),
      "function 0 (main.f) at 0 (jump): label 9 is outside the code's 2.",
    ],
    [
      "a dictionary item's type",
      holding([{ kind: 'type', type: 9 }]),
      'dictionary 0 slot 0: type 9 is outside',
    ],
    [
      "a pass's constant",
      holding([{ kind: 'passes', items: [{ kind: 'constant', constant: 9 }] }]),
      'dictionary 0 slot 0 pass 0: constant 9 is outside',
    ],
    [
      "the job server's entry",
      { ...valid, purpose: { kind: 'program', jobServer: 9 } },
      'job server: function 9 is outside',
    ],
    [
      "a test suite's entry",
      {
        ...valid,
        purpose: { kind: 'tests', list: 0, run: 0, suites: [{ title: 'S', function: 9 }] },
      },
      'suite S: function 9 is outside',
    ],
    ["a start's target", startingAt(missing), "start main's target: function 9 is outside"],
    [
      "a start's target dictionary",
      startingAt(unlisted),
      "start main's target dictionary: dictionary 9 is outside",
    ],
    [
      "a dictionary item's instance",
      holding([{ kind: 'instance', instance: unlisted }]),
      'dictionary 0 slot 0 dictionary: dictionary 9 is outside',
    ],
    [
      "a type's dispose",
      {
        ...valid,
        types: [
          {
            kind: 'shared',
            name: 'H',
            arguments: [],
            disposable: false,
            heap: false,
            value: 0,
            dispose: unlisted,
          },
        ],
      },
      'type 0 (H) dispose dictionary: dictionary 9 is outside',
    ],
  ])('refuses %s outside its table', (_, definition, issue) => {
    expect(validationIssues(definition).join('\n')).toContain(issue);
  });

  it('reads a value nested past any host stack to its bottom', () => {
    let nested: Value = { kind: 'handle', object: 0 };
    for (let depth = 0; depth < 100_000; depth += 1) {
      nested = { kind: 'tuple', elements: [nested] };
    }
    expect(validationIssues({ ...valid, constants: [nested] })).toEqual([
      'constant 0: holds a handle, to object 0.',
    ]);
  });
});
