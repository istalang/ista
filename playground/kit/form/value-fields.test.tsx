/**
 * @vitest-environment happy-dom
 *
 * A form's fields: a value of every kind of type the interface can describe is typed in and
 * comes out the same, and a value shown comes back as it was when its fields are typed again.
 */

import { encodeJson } from '@istalang/ista/json';
import type { Typed } from '@istalang/ista/playground';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import fc from '../../../test/fast-check.ts';
import { typedValues } from '../schema/typed.test-kit.ts';
import { draftOf } from './draft.test-kit.ts';
import type { Draft } from './draft.ts';
import { Form } from './form.tsx';

afterEach(cleanup);

/** A form of `typed` rendered, and what it hands over at a press of its button; undefined while it lacks something. */
function formed(typed: Typed, first?: Draft): () => string | undefined {
  let made: string | undefined;
  render(
    <Form
      {...(first === undefined ? {} : { first: { value: first } })}
      fields={[{ name: 'value', typed }]}
      name="tested"
      onSubmit={([value]) => {
        made = encodeJson(value);
      }}
      submit={SEND}
    />,
  );
  return () => {
    made = undefined;
    fireEvent.click(screen.getByRole('button', { name: SEND }));
    return made;
  };
}

const SEND = 'Send';
const field = (label: string) =>
  screen
    .getAllByLabelText(label, { exact: false })
    .find((each) => each instanceof HTMLInputElement) ?? document.body;
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const choose = (group: string, name: string) =>
  fireEvent.click(
    within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name }),
  );

/** Every kind of type at once, each named for what it is. */
const everyKind: Typed = {
  types: {
    '/pkg/main.Shift': {
      oneOf: [
        { type: 'object', properties: { _type: { const: 'Day' } }, required: ['_type'] },
        {
          type: 'object',
          properties: { _type: { const: 'Night' }, hours: { type: 'integer' } },
          required: ['_type', 'hours'],
        },
      ],
    },
  },
  schema: {
    type: 'object',
    properties: {
      whole: { type: 'integer' },
      ratio: { type: 'number' },
      half: { type: 'boolean' },
      name: { type: 'string' },
      nothing: { type: 'null' },
      maybe: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      list: { type: 'array', items: { type: 'integer' } },
      table: { type: 'object', additionalProperties: { type: 'boolean' } },
      pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'integer' }] },
      shift: { $ref: '#/$defs/~1pkg~1main.Shift' },
      size: { enum: ['small', 'large'] },
    },
    required: [
      'whole',
      'ratio',
      'half',
      'name',
      'nothing',
      'maybe',
      'list',
      'table',
      'pair',
      'shift',
      'size',
    ],
  },
};

/** A struct whose last field is an optional the type lets be left out, as the leave example's. */
const decision: Typed = {
  types: {},
  schema: {
    type: 'object',
    properties: {
      approved: { type: 'boolean' },
      by: { type: 'string' },
      note: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    },
    required: ['approved', 'by'],
  },
};

/** Thirty digits: past what a JavaScript number holds exactly. */
const hugeWhole = '9'.repeat('a whole number of thirty digits'.length);

describe("a form's fields", () => {
  it('say what is missing while nothing is typed', () => {
    const made = formed(everyKind);
    expect(document.body.textContent).not.toContain('An Int, like 3');
    expect(made()).toBeUndefined();
    expect(document.body.textContent).toContain('An Int, like 3');
  });

  it('make a value of every kind of type as it is typed, a whole number beyond a JavaScript number exact', () => {
    const made = formed(everyKind);
    type('whole', hugeWhole);
    type('ratio', '2.5');
    choose('half', 'true');
    type('name', 'ada');
    type('maybe', 'so');
    press('Add to list');
    type('list 1', '7');
    press('Add to table');
    type('table key 1', 'open');
    choose('table value 1', 'false');
    type('pair 1', 'x');
    type('pair 2', '2');
    choose('shift', 'Night');
    type('hours', '8');
    choose('size', '"large"');
    // Canonical JSON: the keys in order.
    expect(made()).toBe(
      `{"half":true,"list":[7],"maybe":"so","name":"ada","nothing":null,"pair":["x",2],"ratio":2.5,"shift":{"_type":"Night","hours":8},"size":"large","table":{"open":false},"whole":${hugeWhole}}`,
    );
  });

  it('take an item and an entry away again', () => {
    const made = formed(everyKind, draftOf({ list: [1, 2], table: { a: true } }, everyKind));
    press('Remove list 1');
    press('Remove table 1');
    expect(made()).toBeUndefined();
    expect(screen.queryByLabelText('list 2', { exact: false })).toBeNull();
    expect(field('list 1')).toHaveProperty('value', '2');
  });
});

describe("a form's fields, of an optional", () => {
  it('ask for an optional text in one field, which left empty is none', () => {
    const made = formed({ types: {}, schema: { anyOf: [{ type: 'string' }, { type: 'null' }] } });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(document.body.textContent).toContain('String, optional');
    expect(made()).toBe('null');
    type('value', 'late');
    expect(made()).toBe('"late"');
  });

  it('ask once for an optional field its type lets be left out, and leave it out while empty', () => {
    const made = formed(decision);
    // The struct is all the form asks for: its fields are the form's own, under no name.
    expect(screen.queryByText('value')).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'note' })).toBeNull();
    choose('approved', 'true');
    type('by', 'omid');
    expect(made()).toBe('{"approved":true,"by":"omid"}');
    type('note', 'enjoy');
    expect(made()).toBe('{"approved":true,"by":"omid","note":"enjoy"}');
  });

  it('ask whether an optional of a structure is none or a value', () => {
    const made = formed({
      types: {},
      schema: { anyOf: [{ type: 'array', items: { type: 'integer' } }, { type: 'null' }] },
    });
    expect(made()).toBe('null');
    choose('value', 'a value');
    expect(made()).toBe('[]');
  });
});

describe("a form's fields, over any value", () => {
  it('give back any value shown once each of its fields is typed again as it stands', () => {
    fc.assert(
      fc.property(typedValues, ({ typed, value }) => {
        // The one before is gone whatever became of it: a failing case is told by its own failure.
        cleanup();
        const made = formed(typed, draftOf(value, typed));
        for (const input of document.querySelectorAll<HTMLInputElement>('input, textarea')) {
          const shown = input.value;
          fireEvent.change(input, { target: { value: `${shown} ` } });
          fireEvent.change(input, { target: { value: shown } });
        }
        expect(made()).toBe(encodeJson(value));
      }),
      { numRuns: 40 },
    );
  });
});
