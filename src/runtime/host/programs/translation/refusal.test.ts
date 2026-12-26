/**
 * A part of a snapshot naming a table's reference bare, with no line of its own (values.ts
 * `renumbering`), is refused by the translation, never kept at the older program's number.
 */

import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renumbered, tableKinds } from '../../../../definition/references.ts';
import {
  constantId,
  dictionaryId,
  functionId,
  moduleId,
} from '../../../../definition/table-ids.ts';
import { ValueTranslation } from './values.ts';

const bare = {
  function: functionId,
  constant: constantId,
  module: moduleId,
  dictionary: dictionaryId,
};

describe('a bare reference in a part of a snapshot', () => {
  // No plan is read: a bare reference is refused before anything is looked up.
  const { renumbering } = new ValueTranslation([], 0, {} as never);

  it.each(Object.entries(bare))('of the %s table is refused', (_, id) => {
    expect(() => renumbered(z.strictObject({ added: id }), { added: 1 }, renumbering)).toThrow(
      'bare, which nothing translates',
    );
  });

  it('has a line for every table a Definition refers into', () => {
    expect(tableKinds.filter((kind) => renumbering[kind] === undefined)).toEqual([]);
  });
});
