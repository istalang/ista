/**
 * Types of the interface's schema dialect with a value of each, for the tests of what reads a
 * schema: every kind of type the language gives a program's interface, nested in each other, as
 * the toolchain writes them (a named type through its `$ref`, an enum's variants tagged).
 */

import type { JsonValue } from '@istalang/ista/interface';
import { type Typed, variantTagKey } from '@istalang/ista/playground';
import type { Arbitrary } from 'fast-check';
import fc from '../../../test/fast-check.ts';

/** A type, and a value of it as its JSON decodes: every whole number a `BigInt`. */
interface Sample {
  readonly schema: JsonValue;
  readonly value: Arbitrary<unknown>;
}

const sample = (schema: JsonValue, value: Arbitrary<unknown>): Sample => ({ schema, value });

const names = fc.constantFrom('id', 'note', 'days', 'half', 'ratio', 'tags');

const leaves: Arbitrary<Sample> = fc.constantFrom(
  // Past a JavaScript number's whole range on both sides, which is what must not be rounded.
  sample({ type: 'integer' }, fc.bigInt({ min: -(2n ** 80n), max: 2n ** 80n })),
  sample(
    { type: 'number' },
    fc.double({ noNaN: true, noDefaultInfinity: true }).filter((float) => !Number.isInteger(float)),
  ),
  sample({ type: 'boolean' }, fc.boolean()),
  sample({ type: 'string' }, fc.string()),
  sample({ type: 'null' }, fc.constant(null)),
  sample({ enum: ['low', 'high'] }, fc.constantFrom('low', 'high')),
);

function fieldsSample(fields: readonly (readonly [string, Sample])[], tag?: string): Sample {
  const properties = Object.fromEntries(fields.map(([name, { schema }]) => [name, schema]));
  const tagged = tag === undefined ? {} : { [variantTagKey]: { const: tag } };
  return sample(
    {
      type: 'object',
      properties: { ...tagged, ...properties },
      required: [...(tag === undefined ? [] : [variantTagKey]), ...fields.map(([name]) => name)],
    },
    fc
      .record(Object.fromEntries(fields.map(([name, { value }]) => [name, value])))
      .map((made) => (tag === undefined ? made : { [variantTagKey]: tag, ...made })),
  );
}

const fieldsOf = (of: Arbitrary<Sample>): Arbitrary<(readonly [string, Sample])[]> =>
  fc.uniqueArray(fc.tuple(names, of), { maxLength: 3, selector: ([name]) => name });

const { sample: samples } = fc.letrec<{ sample: Sample }>((tie) => ({
  sample: fc.oneof<Arbitrary<Sample>[]>(
    { maxDepth: 3 },
    leaves,
    tie('sample').map(({ schema, value }) =>
      // An optional text left empty is none (../form/value-fields.tsx), so none holds the empty one.
      sample(
        { anyOf: [schema, { type: 'null' }] },
        fc.option(value, { nil: null }).map((each) => (each === '' ? null : each)),
      ),
    ),
    tie('sample').map(({ schema, value }) =>
      sample({ type: 'array', items: schema }, fc.array(value, { maxLength: 3 })),
    ),
    tie('sample').map(({ schema, value }) =>
      sample(
        { type: 'object', additionalProperties: schema },
        fc.dictionary(fc.string(), value, { maxKeys: 3 }),
      ),
    ),
    fc.array(tie('sample'), { minLength: 2, maxLength: 3 }).map((items) =>
      sample(
        {
          type: 'array',
          prefixItems: items.map(({ schema }) => schema),
          minItems: items.length,
          maxItems: items.length,
        },
        fc.tuple(...items.map(({ value }) => value)),
      ),
    ),
    fieldsOf(tie('sample')).map((fields) => fieldsSample(fields)),
    fc.tuple(fieldsOf(tie('sample')), fieldsOf(tie('sample'))).map(([first, second]) => {
      const variants = [fieldsSample(first, 'First'), fieldsSample(second, 'Second')];
      return sample(
        { oneOf: variants.map(({ schema }) => schema) },
        fc.oneof(...variants.map(({ value }) => value)),
      );
    }),
  ),
}));

/** A type of the dialect and a value of it, the type reached through a name as a named one is. */
export const typedValues: Arbitrary<{ readonly typed: Typed; readonly value: unknown }> =
  samples.chain(({ schema, value }) =>
    value.map((made) => ({
      typed: {
        schema: { $ref: '#/$defs/~1pkg~1main.Sample' },
        types: { '/pkg/main.Sample': schema },
      },
      value: made,
    })),
  );
