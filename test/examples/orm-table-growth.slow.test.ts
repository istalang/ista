/**
 * What lowering a table for its constant's run costs grows no faster than its struct's fields (the
 * ORM's `tableOf<R>()` is one field loop over `R`, lowered pass by pass): the built `ista check` of
 * one table, lowering's work counted and never timed (../work-counts.test-kit.ts).
 *
 * - **Lowering's work** is its own code's and the flow analyses' it asks the checker for, which are
 *   run for it alone. Checking the struct's declaration and running the program aren't lowering's,
 *   and grow faster than the fields yet (docs/work/compile-time-functions/debts.md).
 * - **What a table of two fields takes** is what every one does, whatever its fields: the library
 *   lowered, the functions a table's program reaches. Past it, four times the fields may take
 *   under six times the work: linear work takes four, and work quadratic in the fields, as
 *   lowering's was, sixteen.
 */

import { expect, it } from 'vitest';
import { longTestTimeout } from '../timeouts.ts';
import { blocksIn, blocksRunBy } from '../work-counts.test-kit.ts';
import { ormProject } from './orm-projects.test-kit.ts';

/** Lowering's code in the build, and the flow analyses it asks for. */
const lowering = ['compiler/lowering/', 'compiler/checker/surface/flow/'];

const types = ['Int', 'String', 'Int?', 'Float', 'Bool'];

/** A module whose one constant is the table of a struct of `fields` fields. */
function tableOfFields(fields: number): string {
  const columns = Array.from(
    { length: fields - 1 },
    (_, at) => `  c${at}: ${types[at % types.length]}\n`,
  ).join('');
  return `from '/lib/orm/schema/annotations' import PrimaryKey
from '/lib/orm/schema/table' import tableOf
struct Wide:
  @PrimaryKey
  id: Int
${columns}const wide = tableOf<Wide>()
`;
}

/** A project linking the ORM's library, with a module of one table for each of `sizes`. */
function projectOfTables(sizes: readonly number[]): string {
  return ormProject(
    Object.fromEntries(sizes.map((fields) => [`wide${fields}.ista`, tableOfFields(fields)])),
  );
}

it(
  'lowers a table of four times the fields in under six times the work',
  () => {
    const project = projectOfTables([2, 60, 240]);
    const work = (fields: number) =>
      blocksIn(blocksRunBy(project, 'check', `wide${fields}.ista`), lowering);
    const [fixed, narrow, wide] = [work(2), work(60), work(240)];
    expect((wide - fixed) / (narrow - fixed)).toBeLessThan(6);
  },
  longTestTimeout,
);
