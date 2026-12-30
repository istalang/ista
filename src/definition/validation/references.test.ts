/**
 * Validation refuses an index outside its table wherever the tables hold one, not only in code,
 * and a handle in a constant, which only a running instance may hold.
 */

import { describe, expect, it } from 'vitest';
import { codeEntry, externEntry, keyedByPlace, programOf } from '../definition.test-kit.ts';
import type { Definition } from '../tables/index.ts';
import type { TypeDefinition } from '../tables/types.ts';
import type { Value } from '../values/values.ts';
import { validationIssues } from './index.ts';

const unit = { kind: 'primitive', name: 'Unit' } as const;
const outside = { kind: 'named', type: 9 } as const;
const common = { arguments: [], disposable: false, heap: false };

/** One code entry giving the one constant, `Unit`. */
const entry = codeEntry(
  [{ type: unit, borrowed: false }],
  [
    { kind: 'constant', dst: 0, constant: 0 },
    { kind: 'return', value: 0, releasing: [] },
  ],
);
const valid = programOf([entry]);

const withType = (type: TypeDefinition): Definition => ({ ...valid, types: [type] });
const withConstant = (constant: Value): Definition => ({ ...valid, constants: [constant] });
const field = (type: typeof outside | typeof unit) => ({ name: 'x', type });
const handle: Value = { kind: 'handle', object: 0 };

describe("validation of the tables' references", () => {
  it('passes a Definition whose every index lands in its table', () => {
    expect(validationIssues(valid)).toEqual([]);
  });

  it("passes a recording build's entry, its statements begun and its variables listed", () => {
    const recorded = {
      ...entry,
      instructions: [{ kind: 'statement' } as const, ...entry.instructions],
      spans: [entry.span, ...entry.spans],
      written: true as const,
      variables: [{ name: 'x', register: 0 }],
    };
    expect(validationIssues({ ...valid, recording: true, functions: [recorded] })).toEqual([]);
    expect(validationIssues({ ...valid, functions: [recorded] })).toEqual([
      'function 0 (main.f): it lists variables, yet no record tells its statements.',
      'function 0 (main.f): it says where statements begin, yet no record tells them.',
    ]);
  });

  it.each<[string, Definition, string]>([
    [
      "a struct field's type outside its table",
      withType({ kind: 'struct', name: 'S', ...common, fields: [field(outside)] }),
      'type 0 (S) field x: type 9 is outside',
    ],
    [
      "a variant field's type outside its table",
      withType({
        kind: 'enum',
        name: 'E',
        ...common,
        variants: [{ name: 'V', fields: [field(outside)] }],
      }),
      'type 0 (E) variant V field x: type 9 is outside',
    ],
    [
      "a shared struct's value outside its table",
      withType({ kind: 'shared', name: 'H', ...common, value: 9 }),
      'type 0 (H) value: type 9 is outside',
    ],
    [
      "a shared struct's dispose outside its table",
      withType({
        kind: 'shared',
        name: 'H',
        ...common,
        value: 0,
        dispose: { kind: 'entry', function: 9 },
      }),
      'type 0 (H) dispose: function 9 is outside',
    ],
    [
      "an extern type's encoder outside its table",
      withType({ kind: 'extern', name: 'X', ...common, encoder: { kind: 'entry', function: 9 } }),
      'type 0 (X) encoder: function 9 is outside',
    ],
    [
      "an alias's type outside its table",
      withType({
        kind: 'alias',
        name: 'A',
        ...common,
        type: { kind: 'tuple', elements: [outside] },
      }),
      'type 0 (A) aliased: type 9 is outside',
    ],
    [
      "a function's module outside its table",
      { ...valid, functions: [{ ...entry, module: 9 }] },
      'function 0 (main.f) module: module 9 is outside',
    ],
    [
      "a register's type outside its table",
      { ...valid, functions: [{ ...entry, registers: [{ type: outside, borrowed: false }] }] },
      'function 0 (main.f) register 0: type 9 is outside',
    ],
    [
      "an extern's result outside its table",
      {
        ...valid,
        functions: [entry, { ...externEntry, result: outside }],
      },
      'function 1 (main.e) result: type 9 is outside',
    ],
    [
      "a constant's closure of a function outside its table",
      withConstant({ kind: 'closure', function: 9, captures: [] }),
      'constant 0: function 9 is outside',
    ],
    [
      "a constant's nested struct of a type outside its table",
      withConstant({ kind: 'tuple', elements: [{ kind: 'struct', type: 9, fields: [] }] }),
      'constant 0: type 9 is outside',
    ],
    [
      "a constant's closure running another entry than its dictionary's",
      {
        ...withConstant({ kind: 'closure', function: 1, captures: [], dictionary: 0 }),
        functions: [entry, entry],
        dictionaries: [{ function: 0, items: [] }],
      },
      'constant 0: runs function 1, carrying dictionary 0 of function 0.',
    ],
    ['a handle in a constant', withConstant(handle), 'constant 0: holds a handle'],
    [
      "a code operand's negative register",
      {
        ...valid,
        functions: [{ ...entry, instructions: [{ kind: 'return', value: -1, releasing: [] }] }],
      },
      'function 0 (main.f) at 0 (return): register -1 is outside',
    ],
    [
      "a variable's register outside its frame",
      {
        ...valid,
        functions: [{ ...entry, written: true, variables: [{ name: 'x', register: 9 }] }],
      },
      'function 0 (main.f) variable x: register 9 is outside',
    ],
    [
      'statements begun in an entry listing no variables',
      {
        ...valid,
        recording: true,
        functions: [
          {
            ...entry,
            instructions: [{ kind: 'statement' }, ...entry.instructions],
            spans: [entry.span, ...entry.spans],
            written: true,
          },
        ],
      },
      'function 0 (main.f): it is told statement by statement, yet lists no variables.',
    ],
  ])('refuses %s', (_, definition, issue) => {
    expect(validationIssues(definition).join('\n')).toContain(issue);
  });
});

describe('validation of the references no list named', () => {
  const defaults = { runs: { kind: 'entry' as const, function: 9 }, fields: [] };

  it.each<[string, Definition, string]>([
    [
      "a struct's defaults",
      withType({ kind: 'struct', name: 'S', ...common, fields: [], defaults }),
      'type 0 (S) defaults: function 9 is outside',
    ],
    [
      "a variant's defaults",
      withType({
        kind: 'enum',
        name: 'E',
        ...common,
        variants: [{ name: 'V', fields: [], defaults }],
      }),
      'type 0 (E) variant V defaults: function 9 is outside',
    ],
    [
      "a shared struct's defaults",
      withType({ kind: 'shared', name: 'H', ...common, value: 0, defaults }),
      'type 0 (H) defaults: function 9 is outside',
    ],
    [
      "an extern's signature reading a slot by a pass, with no code to count it",
      {
        ...valid,
        functions: [entry, { ...externEntry, result: { kind: 'slot', slot: 0, pass: 0 } }],
      },
      'function 1 (main.e) result: register 0 is in no code entry.',
    ],
    [
      "a dictionary's captured type",
      { ...valid, dictionaries: [{ function: 0, items: [], captures: [outside] }] },
      'dictionary 0 capture 0: type 9 is outside',
    ],
  ])('refuses %s', (_, definition, issue) => {
    expect(validationIssues(definition).join('\n')).toContain(issue);
  });
});

describe('an entry named with no dictionary', () => {
  /** An entry calling function 1 as `callee`. */
  const calling = (callee: { kind: 'entry'; function: 1 } | { kind: 'instance'; dictionary: 0 }) =>
    codeEntry(
      [{ type: unit, borrowed: false }],
      [
        { kind: 'call', dst: 0, callee, arguments: [] },
        { kind: 'return', value: 0, releasing: [] },
      ],
    );
  /** `caller` beside `entry` as function 1, which dictionary 0 shares. */
  const sharing = (caller: ReturnType<typeof codeEntry>): Definition =>
    keyedByPlace({ ...programOf([caller, entry]), dictionaries: [{ function: 1, items: [] }] });

  it('passes a call naming a shared entry by its dictionary', () => {
    expect(validationIssues(sharing(calling({ kind: 'instance', dictionary: 0 })))).toEqual([]);
  });

  it.each<[string, Definition, string]>([
    [
      'a call',
      sharing(calling({ kind: 'entry', function: 1 })),
      'function 0 (main.f) at 0 (call): function 1 is shared by instances, named without a dictionary.',
    ],
    [
      "a dictionary's instance item",
      {
        ...sharing(entry),
        dictionaries: [
          { function: 1, items: [{ kind: 'instance', instance: { kind: 'entry', function: 1 } }] },
        ],
      },
      'dictionary 0 slot 0: function 1 is shared by instances, named without a dictionary.',
    ],
    [
      'a constant closure carrying none',
      { ...sharing(entry), constants: [{ kind: 'closure', function: 1, captures: [] }] },
      'constant 0: function 1 is shared by instances, named without a dictionary.',
    ],
  ])('refuses %s', (_, definition, issue) => {
    expect(validationIssues(definition)).toContain(issue);
  });
});
