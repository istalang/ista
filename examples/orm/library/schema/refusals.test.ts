/** What doesn't compile (design.md §2, §3): a bad table at its constant, an insert at the row it is given. */

import { describe, expect, it } from 'vitest';
import { errorsOf } from '../library.test-kit.ts';

const header = `
from './schema/annotations' import Generated, DefaultValue, PrimaryKey, References
from './schema/table' import Schema, tableOf
from './statements/insert' import Conflict, insert
from './statements/writes' import Write
struct User { @PrimaryKey @Generated id: Int, email: String, age: Int? }
const users = tableOf<User>()
`;

/** The errors of the module `body` makes, each as its line's text and its message. */
const refused = (body: string) => errorsOf(header + body);

describe('a table', () => {
  it.each([
    {
      of: 'with no key',
      body: 'struct Bad { id: Int }\nconst bad = tableOf<Bad>()',
      says: 'no primary key (@PrimaryKey)',
    },
    {
      of: 'with a default of another type',
      body: 'struct Bad { @PrimaryKey id: Int, @DefaultValue{"x"} n: Int }\nconst bad = tableOf<Bad>()',
      says: "@DefaultValue of 'n'",
    },
    {
      of: 'counting a column that is not its key',
      body: 'struct Bad { @PrimaryKey id: Int, @Generated n: Int }\nconst bad = tableOf<Bad>()',
      says: 'only as the whole primary key',
    },
    {
      of: 'with two defaults of different types on a field',
      body: 'struct Bad { @PrimaryKey id: Int, @DefaultValue{1} @DefaultValue{"a"} n: Int }',
      at: 'struct Bad',
      says: "'@DefaultValue' is already on this item",
    },
    {
      of: 'referring to a column its target lacks',
      body: 'struct Bad { @PrimaryKey id: Int, @References<User, "nope"> userId: Int }',
      at: 'struct Bad',
      says: '"nope" isn\'t',
    },
    {
      of: 'referring to one its schema lacks',
      body: 'struct Bad { @PrimaryKey id: Int, @References<User, "id"> userId: Int }\nconst bad = Schema.of([tableOf<Bad>()])',
      says: "a table that isn't there",
    },
  ])('$of is an error', ({ body, says, at = 'const bad' }) => {
    expect(refused(body)).toEqual([
      { at: expect.stringContaining(at), message: expect.stringContaining(says) },
    ]);
  });
});

describe('an insert', () => {
  const at = (row: string, conflict = '') =>
    refused(`fn write() -> Write<User>: insert(into: users, row: ${row}${conflict})`);

  it('compiles with every field but those the database fills', () => {
    expect(at('struct{email: "a", age: none}')).toEqual([]);
    expect(at('struct{email: "a", age: 3}', ', onConflict: Conflict.Replace(["email"])')).toEqual(
      [],
    );
  });

  it.each([
    { of: 'missing a field', row: 'struct{email: "a"}', says: "New<User> needs a value for 'age'" },
    {
      of: 'giving a generated one',
      row: 'struct{id: 1, email: "a", age: none}',
      says: "struct has no field 'id'",
    },
    {
      of: 'giving one of another type',
      row: 'struct{email: 3, age: none}',
      says: 'Expected String, found Int',
    },
    {
      of: 'giving one the table lacks',
      row: 'struct{email: "a", age: none, nme: "b"}',
      says: "struct has no field 'nme'",
    },
  ])('$of does not', ({ row, says }) => {
    expect(at(row)).toEqual([expect.objectContaining({ message: expect.stringContaining(says) })]);
  });

  it.each([
    {
      of: 'a generated one among several rows',
      made: 'insert(into: users, rows: [struct{id: 1, email: "a", age: none}])',
      says: "struct has no field 'id'",
    },
    {
      of: 'a whole row read back, its generated field with it',
      made: 'insert(into: users, row: User{id: 1, email: "a", age: none})',
      says: 'Expected New<User>, found User',
    },
    {
      of: 'a spread of a whole row',
      made: 'insert(into: users, row: struct{...User{id: 1, email: "a", age: none}})',
      says: 'Expected New<User>, found User',
    },
  ])('$of does not', ({ made, says }) => {
    expect(refused(`fn write() -> Write<User>: ${made}`)).toEqual([
      expect.objectContaining({ message: expect.stringContaining(says) }),
    ]);
  });

  it('naming a field that is none on a conflict does not', () => {
    expect(at('struct{email: "a", age: none}', ', onConflict: Conflict.Replace(["nme"])')).toEqual([
      expect.objectContaining({
        message: expect.stringContaining('"nme" doesn\'t meet keyof(User)'),
      }),
    ]);
  });
});
