/**
 * What made a `Type` (§4.6): the variants of the prelude's private enum its one field holds, by
 * which the checker reads back what a function computing an alias gave. Beside the declarations
 * the toolchain knows by name (index.ts), these being variants, which no role and name find.
 */

export const typeMakers = { of: 'Of', literal: 'Literal', union: 'Union' } as const;
