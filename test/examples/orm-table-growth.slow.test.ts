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

import { realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { istaProcess } from '../built-modules.test-kit.ts';
import { tempProject } from '../project.test-kit.ts';
import { longTestTimeout } from '../timeouts.ts';
import { blocksIn, blocksRunBy } from '../work-counts.test-kit.ts';

const library = fileURLToPath(new URL('../../examples/orm/library', import.meta.url));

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
  const project = realpathSync(
    tempProject(
      Object.fromEntries(sizes.map((fields) => [`wide${fields}.ista`, tableOfFields(fields)])),
    ),
  );
  writeFileSync(
    join(project, 'package.ista'),
    `from '/std/package' import Package, Source
const package = Package:
  name: "example.com/orm/growth"
  version: "0.1.0"
  ista: "^0.1"
  license: "UNLICENSED"
  links:
    "/lib/orm": Source.Path(dir: "${relative(project, library)}")
`,
  );
  const vendored = istaProcess(project, 'vendor');
  if (vendored.code !== 0) {
    throw new Error(`The library wasn't vendored:\n${vendored.err}`);
  }
  return project;
}

it(
  'lowers a table of four times the fields in under six times the work',
  async () => {
    const project = projectOfTables([2, 60, 240]);
    const work = async (fields: number) =>
      blocksIn(await blocksRunBy(project, 'check', `wide${fields}.ista`), lowering);
    const [fixed, narrow, wide] = await Promise.all([work(2), work(60), work(240)]);
    expect((wide - fixed) / (narrow - fixed)).toBeLessThan(6);
  },
  longTestTimeout,
);
