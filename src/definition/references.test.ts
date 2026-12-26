/**
 * Renumbering a Definition's references (references.ts): every reference of each kind is found, and
 * nothing else changes, so a Definition whose tables are reordered with their references still
 * holds, and reordered back is the one it was. The walk says where each reference sits, hands a
 * value over whole where asked, and finds a snapshot's object ids.
 */

import { describe, expect, it } from 'vitest';
import { programRunning } from '../../test/main-programs.test-kit.ts';
import { definitionOf } from '../../test/main-runs.test-kit.ts';
import { startToEnd, testRuntime } from '../runtime/runtime.test-kit.ts';
import { encodeDefinition } from './definition.ts';
import { type Renumbering, renumbered, tableKinds } from './references.ts';
import { type Definition, tables } from './tables/index.ts';
import { validationIssues } from './validation/index.ts';
import { value as valueSchema } from './values/on-disk.ts';
import type { Value } from './values/values.ts';

const program = definitionOf(
  programRunning(
    'String',
    [
      'const shapes: Array<Shape> = [Square(2), Dot]',
      'const areas = shapes.map(area)',
      'String(Money{cents: areas[0]}.cents) + " " + Error{message: "m", code: "c"}.trace',
    ].join('\n'),
    `struct Money:
  cents: Int

enum Shape:
  Dot
  Square(side: Int)

fn area(shape: Shape) -> Int:
  match shape:
    case Dot: 0
    case Square(side): side * side`,
  ),
);

/** Each table of `definition` in reverse, its references renumbered to match. */
function reversed(definition: Definition): Definition {
  const last = (count: number) => (id: number) => count - 1 - id;
  const turned = renumbered(tables, definition, {
    function: last(definition.functions.length),
    type: last(definition.types.length),
    constant: last(definition.constants.length),
    module: last(definition.modules.length),
  });
  return {
    ...turned,
    modules: [...turned.modules].reverse(),
    types: [...turned.types].reverse(),
    functions: [...turned.functions].reverse(),
    constants: [...turned.constants].reverse(),
  };
}

describe('renumbered', () => {
  it('gives back the very value when nothing is renumbered', () => {
    expect(renumbered(tables, program, {})).toBe(program);
  });

  it('renumbers every reference: tables reordered with them still hold, run alike, and reorder back', async () => {
    const turned = reversed(program);
    expect(turned).not.toEqual(program);
    expect(validationIssues(turned)).toEqual([]);
    const ran = await startToEnd(testRuntime(), encodeDefinition(turned));
    expect(ran).toEqual(await startToEnd(testRuntime(), encodeDefinition(program)));
    expect(ran).toMatchObject({ kind: 'finished', outcome: expect.stringContaining('4 ') });
    expect(reversed(turned)).toEqual(program);
  });
});

describe('the path of a walk', () => {
  it('leads, from the value walked, to each reference a renumbering is given', () => {
    const path: (string | number)[] = [];
    const led: unknown[] = [];
    const found: number[] = [];
    const following = (id: number) => {
      led.push(path.reduce<unknown>((at, step) => (at as Record<string, unknown>)[step], program));
      found.push(id);
      return id;
    };
    renumbered(tables, program, {
      path,
      ...Object.fromEntries(tableKinds.map((kind) => [kind, following])),
      register: following,
      label: following,
    });
    expect(found.length).toBeGreaterThan(program.functions.length);
    expect(led).toEqual(found);
    expect(path).toEqual([]);
  });
});

describe('a value', () => {
  const closure: Value = { kind: 'closure', function: 1, captures: [] };
  const held: Value = { kind: 'tuple', elements: [closure, { kind: 'handle', object: 3 }] };
  const counting = (): { readonly met: number[]; readonly renumbering: Renumbering } => {
    const met: number[] = [];
    const note = (id: number) => met.push(id) && id + 1;
    return { met, renumbering: { function: note, object: note } };
  };

  it('is entered where nothing takes it whole, an object id renumbered as a function is', () => {
    const { met, renumbering } = counting();
    expect(renumbered(valueSchema, held, renumbering)).toEqual({
      kind: 'tuple',
      elements: [
        { ...closure, function: 2 },
        { kind: 'handle', object: 4 },
      ],
    });
    expect(met).toEqual([1, 3]);
  });

  it('is handed over whole, and not entered, where `value` takes it', () => {
    const { met, renumbering } = counting();
    const taken: Value[] = [];
    const taking = (each: Value) => {
      taken.push(each);
      return null;
    };
    expect(renumbered(valueSchema, held, { ...renumbering, value: taking })).toBeNull();
    expect(taken).toEqual([held]);
    expect(met).toEqual([]);
  });
});

describe('what names an instance', () => {
  const captured: Value = { kind: 'closure', function: 2, captures: [] };
  const closure: Value = { kind: 'closure', function: 1, captures: [captured] };
  const met: number[] = [];
  const note = (id: number) => met.push(id) && id;

  it('is renumbered as any reference where no instance is renamed', () => {
    met.length = 0;
    renumbered(valueSchema, closure, { function: note });
    expect(met).toEqual([1, 2]);
  });

  it("is the renaming's whole, and no reference of the entries' line, its captures still walked", () => {
    met.length = 0;
    const renamed = renumbered(valueSchema, closure, {
      function: note,
      type: note,
      instance: {
        reference: (reference) => reference,
        closure: (target) => ({ ...target, function: target.function + 10 }),
      },
    });
    expect(renamed).toEqual({
      kind: 'closure',
      function: 11,
      captures: [{ ...captured, function: 12 }],
    });
    expect(met).toEqual([]);
  });
});
