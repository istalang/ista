/**
 * The form's draft over an interface the compiler itself wrote, held to the program's own
 * decoder: any value a start's schema admits goes into a draft, comes out, and the program
 * reads of it what it reads of the value itself. draft.test.ts holds the draft to a dialect
 * written by hand; this holds it to the writer, so a schema the compiler spells anew, or a
 * value the draft cannot give (a field with a default, `Json`), fails here.
 *
 * - **What is compared is what the program read,** echoed back, never the JSON sent: a key left
 *   out and its default, or an optional's `null`, are one value to the program.
 * - A type crossing as its text (a `Duration`) is a text to a form, and its decoder refuses most
 *   texts, so none is among these.
 */

import { shapeOf, type Typed } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { admitted } from '../../../src/cli/json-schema-arbitrary.test-kit.ts';
import { echoing } from '../../../src/compiler/program-interface/echoing.test-kit.ts';
import fc from '../../../test/fast-check.ts';
import { draftOf } from './draft.test-kit.ts';
import { filled } from './draft.ts';

const main = `from '/std/json' import Json, JsonBigInt, JsonName

enum Shape { Circle(radius: Int), Box(width: Int, height: Int), Empty }

struct Person:
  name: String

  @JsonName{"years"}
  age: Int?

  @JsonBigInt
  id: Int
  ratio: Float
  flag: Bool
  nothing: Unit
  tags: Array<String>
  scores: Map<String, Int>
  pair: (Int, Bool)
  level: "low" | "high"
  shape: Shape

struct Folder:
  name: String
  children: Array<Folder>

struct Noted:
  by: String
  note: String = "none"
  tags: Array<String> = ["new"]
  seen: Int? = 3

struct Loose:
  any: Json

fn echoPerson(value: Person) -> Person: value
fn echoFolder(value: Folder) -> Folder: value
fn echoShapes(value: Array<Shape?>) -> Array<Shape?>: value
fn echoNoted(value: Noted) -> Noted: value
fn echoLoose(value: Loose) -> Loose: value
`;

describe('a draft over an interface the compiler wrote', () => {
  const { written, echo } = echoing(main);
  const startOf = (name: string) =>
    written.starts.find(({ key }) => key.startsWith(`/pkg/main.${name}(`));
  /** What the start named `name` reads: its one input's type, as a form is given it. */
  const inputOf = (name: string): Typed => ({
    schema: startOf(name)?.parameters[0]?.schema ?? {},
    types: written.types.read,
  });

  it.each([
    ['echoPerson', 'every kind of field'],
    ['echoFolder', 'a type holding itself'],
    ['echoShapes', 'an array of optional variants'],
    ['echoNoted', 'fields with defaults'],
    ['echoLoose', 'Json'],
  ])('gives the program any value %s reads: %s', async (name) => {
    const typed = inputOf(name);
    const key = startOf(name)?.key ?? '';
    expect(shapeOf(typed).kind).not.toBe('any');
    await fc.assert(
      fc.asyncProperty(admitted(typed.schema, typed.types), async (value) => {
        const { value: read, problems } = filled(draftOf(value, typed), typed);
        expect([...problems]).toEqual([]);
        const given = await echo(key, value);
        // Every value these schemas admit, the decoder reads: none of them crosses as its text.
        expect(given).toBeDefined();
        expect(await echo(key, read)).toEqual(given);
      }),
      { numRuns: 60 },
    );
  });

  it("reads a struct's and a variant's fields in the order declared, by their JSON keys", () => {
    const typed = inputOf('echoPerson');
    const person = shapeOf(typed);
    const fields = person.kind === 'struct' ? person.fields : [];
    expect(fields.map(({ name }) => name)).toEqual([
      'name',
      'years',
      'id',
      'ratio',
      'flag',
      'nothing',
      'tags',
      'scores',
      'pair',
      'level',
      'shape',
    ]);
    const shape = shapeOf({ ...typed, schema: fields.at(-1)?.schema ?? {} });
    const box =
      shape.kind === 'enum' ? shape.variants.find(({ name }) => name === 'Box') : undefined;
    expect(box?.fields.map(({ name }) => name)).toEqual(['width', 'height']);
  });

  it.each<[string, Record<string, unknown>]>([
    ['an empty text', { note: '' }],
    ['an empty array', { tags: [] }],
    ['none', { seen: null }],
  ])(
    'gives the program %s in a field with a default, never the default in its place',
    async (_what, field) => {
      const typed = inputOf('echoNoted');
      const key = startOf('echoNoted')?.key ?? '';
      const value = { by: 'ada', ...field };
      const { value: read, problems } = filled(draftOf(value, typed), typed);
      expect([...problems]).toEqual([]);
      expect(await echo(key, read)).toEqual(await echo(key, value));
    },
  );
});
