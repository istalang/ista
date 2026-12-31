/** Each spelling of an interface's schemas read back by the reader beside its writer, and by no other. */

import { describe, expect, it } from 'vitest';
import { shapeOf } from './interface-shape.ts';
import { dialect, isStated, type JsonSchema } from './schema-dialect.ts';

const { bigInt, float, decimal, time, optional, named } = dialect;

const kindOf = (schema: JsonSchema) => shapeOf({ schema, types: {} }).kind;

describe("a schema of an interface's dialect", () => {
  it('is read as the type it was written for, either way', () => {
    expect([bigInt.write, bigInt.read].map(kindOf)).toEqual(['int', 'int']);
    expect([float.write, float.read].map(kindOf)).toEqual(['float', 'float']);
    expect(kindOf(decimal.schema)).toBe('decimal');
    expect(kindOf(time.schema)).toBe('time');
    expect(kindOf({ type: 'string' })).toBe('string');
  });

  it('is an optional of what it may hold, whatever that is', () => {
    const inners = [bigInt.read, float.write, decimal.schema, optional.schema({})];
    for (const inner of inners) {
      expect(shapeOf({ schema: optional.schema(inner), types: {} })).toEqual({
        kind: 'optional',
        of: inner,
      });
    }
  });

  it('names a type by its key, whatever its text holds', () => {
    const key = '/pkg/a~1b/main.Box<#/pkg/main.Leave<>>';
    const schema = named.schema(key);
    expect(isStated(schema) && named.key(schema)).toBe(key);
    expect(schema).toEqual({ $ref: '#/$defs/~1pkg~1a~01b~1main.Box<#~1pkg~1main.Leave<>>' });
  });

  it('is anything where it is spelled in no way of the dialect', () => {
    expect(kindOf({ anyOf: [{ type: 'string' }, { type: 'integer' }] })).toBe('any');
  });
});
