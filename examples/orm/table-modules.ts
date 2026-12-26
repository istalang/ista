/**
 * Modules of many tables, each a struct of 15 columns with a query, by which what checking the
 * ORM's tables costs is measured: timed (check-speed.ts), and counted
 * (test/examples/orm-tables-kept.slow.test.ts).
 */

/** How many tables a module holds. */
export const tables = 60;

/** The types of the fourteen columns beside a key. */
const types = 'Int String Int? Float Time Int String Int? Float Time Int String Int? Float'.split(
  ' ',
);
const columns = types.map((type, at) => `  c${at}: ${type}\n`).join('');

const header = `
from '/std/time' import Time
from '/lib/orm/expressions/expr' import expr
from '/lib/orm/schema/annotations' import PrimaryKey
from '/lib/orm/schema/table' import tableOf, TableOf
from '/lib/orm/statements/query' import Query, query
`;

/** The module whose struct of each name is a table, made and queried as `declared` says. */
const moduleOf = (declared: (name: string) => string): string =>
  header +
  Array.from(
    { length: tables },
    (_, at) => `struct T${at}:\n  @PrimaryKey\n  id: Int\n${columns}${declared(`T${at}`)}`,
  ).join('');

const asked = (table: string) =>
  `query(pick: ["id", "c1"], from: ${table}, where: expr { it.c0 == 3 and it.c2 > 4 })`;

/** The tables and their queries in functions: checked, never run. */
export const inFunctions = moduleOf(
  (name) => `fn all${name}() -> TableOf<${name}>: tableOf<${name}>()
fn some${name}() -> Query<{ id: Int, c1: String }>: ${asked(`all${name}()`)}
`,
);

/** The tables and their queries in constants, as a program keeps them: each computed too. */
export const inConstants = moduleOf(
  (name) => `const all${name} = tableOf<${name}>()
const some${name} = ${asked(`all${name}`)}
`,
);
