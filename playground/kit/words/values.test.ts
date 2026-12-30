/**
 * A value in the page's words: written as Ista writes it, with the names its type gives, and as
 * its JSON alone says where the page has no type.
 */

import { type Typed, untyped } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { typeWords } from '../schema/type-words.ts';
import { written } from './values.ts';

const types: Typed['types'] = {
  '/pkg/main.Leave': {
    type: 'object',
    properties: {
      employee: { type: 'string' },
      days: { type: 'integer' },
      ratio: { type: 'number' },
      note: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      tags: { type: 'array', items: { type: 'string' } },
    },
    required: ['employee', 'days', 'ratio', 'tags'],
  },
  '/std/prelude.Result<String, String>': {
    typeArguments: [{ type: 'string' }, { type: 'string' }],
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
  '/pkg/main.Box</pkg/main.Leave>': {
    typeArguments: [{ $ref: '#/$defs/~1pkg~1main.Leave' }],
    type: 'object',
    properties: { held: { $ref: '#/$defs/~1pkg~1main.Leave' } },
    required: ['held'],
  },
  '/pkg/main.Shape': {
    oneOf: [
      { type: 'object', properties: { _type: { const: 'Square' } }, required: ['_type'] },
      {
        type: 'object',
        properties: { _type: { const: 'Rect' }, w: { type: 'integer' }, h: { type: 'integer' } },
        required: ['_type', 'w', 'h'],
      },
    ],
  },
};

const of = (schema: Typed['schema']): Typed => ({ schema, types });
const named = (key: string) => of({ $ref: `#/$defs/${key.replaceAll('/', '~1')}` });

describe('a value as Ista writes it', () => {
  it('names a struct and writes its fields, a float with its point, an optional as none', () => {
    expect(
      written(
        '{"days":3,"employee":"sara","note":null,"ratio":2,"tags":["a"]}',
        named('/pkg/main.Leave'),
      ),
    ).toBe('Leave{employee: "sara", days: 3, ratio: 2.0, note: none, tags: ["a"]}');
  });

  it('writes a field its type lets be left out, and the JSON leaves out, as none', () => {
    expect(
      written('{"days":3,"employee":"sara","ratio":2,"tags":[]}', named('/pkg/main.Leave')),
    ).toBe('Leave{employee: "sara", days: 3, ratio: 2.0, note: none, tags: []}');
  });

  it('writes the unit as (), though JSON gives it the null of an optional left empty', () => {
    expect(written('null', { schema: { type: 'null' }, types })).toBe('()');
    const optional = { anyOf: [{ type: 'string' }, { type: 'null' }] };
    expect(written('null', { schema: optional, types })).toBe('none');
  });

  it('calls a variant: its one field by position, several by name, none bare', () => {
    expect(
      written('{"_type":"Ok","value":"sent"}', named('/std/prelude.Result<String, String>')),
    ).toBe('Ok("sent")');
    expect(written('{"_type":"Rect","h":2,"w":1}', named('/pkg/main.Shape'))).toBe(
      'Rect(w: 1, h: 2)',
    );
    expect(written('{"_type":"Square"}', named('/pkg/main.Shape'))).toBe('Square');
  });

  it('writes a tuple, a map and an empty map', () => {
    const pair = of({
      type: 'array',
      prefixItems: [{ type: 'integer' }, { type: 'string' }],
      minItems: 2,
      maxItems: 2,
    });
    expect(written('[1,"a"]', pair)).toBe('(1, "a")');
    const map = of({ type: 'object', additionalProperties: { type: 'integer' } });
    expect(written('{"a":1}', map)).toBe('["a": 1]');
    expect(written('{}', map)).toBe('[:]');
  });

  it('keeps a whole number of any size exact', () => {
    expect(written('123456789012345678901234567890', untyped)).toBe(
      '123456789012345678901234567890',
    );
  });

  it('writes a value of no known type as its JSON says, a variant still by its call', () => {
    expect(written('{"by":"omid","approved":true}', untyped)).toBe('{by: "omid", approved: true}');
    // A struct its type does not name is written as its literal is.
    const nameless = of({
      type: 'object',
      properties: { id: { type: 'integer' } },
      required: ['id'],
    });
    expect(written('{"id":2}', nameless)).toBe('struct{id: 2}');
    expect(written('{"_type":"Ok","value":1}', untyped)).toBe('Ok(1)');
    expect(written('not json', untyped)).toBe('not json');
  });
});

describe('a type in words', () => {
  it('is written as Ista writes it', () => {
    expect(typeWords(named('/pkg/main.Leave'))).toBe('Leave');
    expect(typeWords(named('/std/prelude.Result<String, String>'))).toBe('Result<String, String>');
    expect(typeWords(named('/pkg/main.Box</pkg/main.Leave>'))).toBe('Box<Leave>');
    expect(
      typeWords(of({ anyOf: [{ type: 'array', items: { type: 'integer' } }, { type: 'null' }] })),
    ).toBe('Array<Int>?');
    expect(typeWords(of({ type: 'object', additionalProperties: { type: 'number' } }))).toBe(
      'Map<String, Float>',
    );
    expect(typeWords(of({}))).toBe('any value, as JSON');
  });
});
