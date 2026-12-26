/**
 * What checking a table costs grows no faster than its struct's fields (the ORM's `tableOf<R>()` is
 * one field loop over `R`, lowered pass by pass, then run): the built `ista check` of one table, its
 * work counted and never timed (../work-counts.test-kit.ts), the whole build's and that of each
 * part a table's fields weigh on most.
 *
 * - **Lowering's work** is its own code's and the flow analyses' it asks the checker for, which are
 *   run for it alone.
 * - **A struct's declaration** is read about once for each of its fields: its layout, the cut of
 *   its fields and each field found by name (checker/constructs/declarations/).
 * - **The run** lets go of what it built and compares values: a library comparing each column's
 *   name with every one before it grows both with the fields squared, so the two say whether the
 *   ORM's own checks are linear as much as whether the runtime is.
 * - **What a table of two fields takes** is what every one does, whatever its fields: the library
 *   lowered, the functions a table's program reaches. Past it, four times the fields may take
 *   under four and a half times the work, lowering under six: linear work takes four, and work
 *   quadratic in the fields sixteen.
 */

import { realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { istaProcess } from '../built-modules.test-kit.ts';
import { tempProject } from '../project.test-kit.ts';
import { longTestTimeout } from '../timeouts.ts';
import { type BlocksRun, blocksIn, blocksRunBy } from '../work-counts.test-kit.ts';

const library = fileURLToPath(new URL('../../examples/orm/library', import.meta.url));

/** The parts of the build whose work is held, each by its folders under `dist/`. */
const parts = {
  /** Every file of the build. */
  whole: [''],
  /** Lowering's code, and the flow analyses it asks for. */
  lowering: ['compiler/lowering/', 'compiler/checker/surface/flow/'],
  declaration: ['compiler/checker/constructs/declarations/', 'compiler/checker/types/type/fields/'],
  releases: ['runtime/run/holders/lifetimes/'],
  equality: ['definition/values/', 'foundation/language/values/'],
} as const;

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

describe('a table of four times the fields', { timeout: longTestTimeout }, () => {
  const sizes = [2, 60, 240] as const;
  let ran: readonly BlocksRun[] = [];

  // A hook's limit is its own, whatever its suite's: three checks run without a JIT.
  beforeAll(() => {
    const project = projectOfTables(sizes);
    ran = sizes.map((fields) => blocksRunBy(project, 'check', `wide${fields}.ista`));
  }, longTestTimeout);

  /** How many times the work of `part` at 60 fields its work at 240 is, past a table of two's. */
  function growthOf(part: keyof typeof parts): number {
    const [fixed = 0, narrow = 0, wide = 0] = ran.map((each) => blocksIn(each, parts[part]));
    return (wide - fixed) / (narrow - fixed);
  }

  it('is lowered in under six times the work', () => {
    expect(growthOf('lowering')).toBeLessThan(6);
  });

  it.each(['whole', 'declaration', 'releases', 'equality'] as const)(
    'takes under four and a half times the work: %s',
    (part) => {
      expect(growthOf(part)).toBeLessThan(4.5);
    },
  );
});
