/**
 * What checking a table costs grows no faster than its struct's fields (the ORM's `tableOf<R>()` is
 * one field loop over `R`, lowered pass by pass, then run): the built `ista check` of one table, its
 * work counted and never timed (../work-counts.test-kit.ts), the whole build's and that of each
 * part a table's fields weigh on most. And what checking fields typed by their defaults costs,
 * which a table's written types never ask: each default is checked to type its field, and is code
 * of its own.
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
 * - **Fields typed by their defaults** are each a parameter of the function their declaration's
 *   fields read as, its default a flow of its own (§5.2, §6.1): a struct's with a literal each, a
 *   struct's each reading the field before it, a variant's and a function's parameters, in one
 *   module, so a part quadratic in any of the four shows. The analyses of a flow (its lifetimes,
 *   its liveness) are held apart from the declaration's own work.
 * - **The notes a table's lowering reads of the checker** are walked once for all the entries its
 *   constant shares with others, never by each for itself, which grew with the entries shared
 *   times all they reach (constants/checked-clean.ts).
 * - **A literal leaving every such field out** is a constant's value read from its syntax, or run
 *   where it is no literal's alone.
 * - **A field loop over a struct named as written** is checked pass by pass, each pass code of the
 *   function's own, where a generic one (`tableOf<R>()`) is checked once: a function of as many
 *   blocks as fields, so what a rule over its flow keeps per block (the copy demands' keeps, the
 *   lifetime analysis's names), and what the checker asks of the struct at each index (its keys,
 *   whether it holds a value), show where they grow with the fields. Under five times, not four
 *   and a half: a variable each pass may write (`n` here) is named by every write reaching a read
 *   of it, one more each pass (docs/work/compile-time-functions/debts.md).
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { longTestTimeout } from '../timeouts.ts';
import { type BlocksRun, blocksIn, blocksRunBy } from '../work-counts.test-kit.ts';
import { ormProject } from './orm-projects.test-kit.ts';

/** The parts of the build whose work is held, each by its folders under `dist/`. */
const parts = {
  /** Every file of the build. */
  whole: [''],
  /** Lowering's code, and the flow analyses it asks for. */
  lowering: ['compiler/lowering/', 'compiler/checker/surface/flow/'],
  declaration: ['compiler/checker/constructs/declarations/', 'compiler/checker/types/type/fields/'],
  releases: ['runtime/run/holders/lifetimes/'],
  equality: ['definition/values/', 'foundation/language/values/'],
  /** What reads a flow's values and inputs: the lifetime analysis, and liveness with the graph. */
  flowAnalyses: ['compiler/checker/rules/lifetimes/', 'compiler/checker/surface/flow/'],
  /** The set questions, asked of the struct at each index. */
  algebra: ['compiler/checker/types/algebra/'],
  /** The walk of what entries read for their notes. */
  notes: ['foundation/structures/memo/entries/notes.js'],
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

const defaults = ['1', '"a"', '1.5', 'true', '2'];

/** `fields` fields or parameters `c0`…, each typed by the default `valueAt` writes, as `written`. */
function defaulted(
  fields: number,
  valueAt: (at: number) => string,
  written: (field: string) => string,
): string {
  return Array.from({ length: fields }, (_, at) => written(`c${at} = ${valueAt(at)}`)).join('');
}

const literal = (at: number) => defaults[at % defaults.length] ?? '1';
const onLine = (field: string) => `  ${field}\n`;

/**
 * A struct of `fields` fields, each typed by its default, and a constant leaving every one to it:
 * read from its literal syntax, each default read where it is declared, or `run`, in a block.
 */
function defaultedLiteral(fields: number, run: boolean): string {
  const constant = run ? 'const wide = { const made = Wide{}; made }' : 'const wide = Wide{}';
  return `struct Wide:
${defaulted(fields, literal, onLine)}${constant}
`;
}

/**
 * A module of four declarations of `fields` fields each, every one typed by its default: a
 * struct's literals, a struct's each reading the one before, a variant's and a function's.
 */
function defaultedFields(fields: number): string {
  const inList = (field: string) => `${field}, `;
  return `struct Literals:
${defaulted(fields, literal, onLine)}struct Chained:
${defaulted(fields, (at) => (at === 0 ? '1' : `c${at - 1} + 1`), onLine)}enum Variants:
  Wide(${defaulted(fields, literal, inList)})
  Narrow
fn parameters(${defaulted(fields, literal, inList)}) -> Int:
  1
`;
}

/** A function over a struct of `fields` fields, named as written, reading each in a field loop. */
function namedFieldLoop(fields: number): string {
  return `struct Wide:
${Array.from({ length: fields }, (_, at) => `  c${at}: Int\n`).join('')}fn total(row: Wide) -> Int:
  let n = 0
  for K in keyof(Wide):
    if row[K] > 0:
      n += row[K]
  n
`;
}

const sizes = [2, 60, 240] as const;

/** What the work of the build's parts says of the modules checked, each at every size. */
interface Growths {
  /** How many times its work at 60 fields a part's work at 240 is, past what two take. */
  readonly growth: (part: keyof typeof parts) => number;
  /** How much of the work 240 fields take past 60 is a part's. */
  readonly share: (part: keyof typeof parts) => number;
}

/**
 * The growths of the modules `moduleOf` writes: each checked once the suite starts, in a process
 * of its own.
 */
function growthsOf(moduleOf: (fields: number) => string): Growths {
  let ran: readonly BlocksRun[] = [];
  // A hook's limit is its own, whatever its suite's: three checks run without a JIT.
  beforeAll(() => {
    const project = ormProject(
      Object.fromEntries(sizes.map((fields) => [`wide${fields}.ista`, moduleOf(fields)])),
    );
    ran = sizes.map((fields) => blocksRunBy(project, 'check', `wide${fields}.ista`));
  }, longTestTimeout);
  const blocksOf = (part: keyof typeof parts) => ran.map((each) => blocksIn(each, parts[part]));
  const added = (part: keyof typeof parts) => {
    const [, narrow = 0, wide = 0] = blocksOf(part);
    return wide - narrow;
  };
  return {
    growth: (part) => {
      const [fixed = 0, narrow = 0, wide = 0] = blocksOf(part);
      return (wide - fixed) / (narrow - fixed);
    },
    share: (part) => added(part) / added('whole'),
  };
}

describe('a table of four times the fields', { timeout: longTestTimeout }, () => {
  const { growth: growthOf, share } = growthsOf(tableOfFields);

  it('is lowered in under six times the work', () => {
    expect(growthOf('lowering')).toBeLessThan(6);
  });

  it('adds under three hundredths of its work in walks for notes', () => {
    expect(share('notes')).toBeLessThan(0.03);
  });

  it.each(['whole', 'declaration', 'releases', 'equality'] as const)(
    'takes under four and a half times the work: %s',
    (part) => {
      expect(growthOf(part)).toBeLessThan(4.5);
    },
  );
});

describe('four times the fields typed by their defaults', { timeout: longTestTimeout }, () => {
  const { growth: growthOf } = growthsOf(defaultedFields);

  it.each(['whole', 'declaration', 'flowAnalyses'] as const)(
    'take under four and a half times the work: %s',
    (part) => {
      expect(growthOf(part)).toBeLessThan(4.5);
    },
  );
});

describe('a literal leaving four times the fields to their defaults', {
  timeout: longTestTimeout,
}, () => {
  const { growth: read } = growthsOf((fields) => defaultedLiteral(fields, false));
  const { growth: run } = growthsOf((fields) => defaultedLiteral(fields, true));

  it('is read in under four and a half times the work', () => {
    expect(read('whole')).toBeLessThan(4.5);
  });

  // Its build past lowering isn't held: the code generator's shared register names are quadratic
  // in the registers an entry holds at once (docs/work/done/compile-time-functions/debts.md).
  it('is lowered for a run in under four and a half times the work', () => {
    expect(run('lowering')).toBeLessThan(4.5);
  });
});

describe('a field loop over four times the fields of a struct named as written', {
  timeout: longTestTimeout,
}, () => {
  const { growth: growthOf } = growthsOf(namedFieldLoop);

  it('is checked in under five times the work', () => {
    expect(growthOf('whole')).toBeLessThan(5);
  });

  it('asks its set questions in under four and a half times the work', () => {
    expect(growthOf('algebra')).toBeLessThan(4.5);
  });
});
