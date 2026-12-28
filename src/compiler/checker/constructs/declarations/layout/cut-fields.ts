/**
 * A declaration's typed fields as a layout reads them: each one the expansion rule cuts read as the
 * error type (expansion/types.ts). A layout is read about once for each field of its struct, so a
 * read asks the cut of the whole list in what never grows with the written fields.
 *
 * - **The written fields' cut is one set** for the declaration, known without checking any code,
 *   and empty unless a field is reported as expanding: with it empty, and no field typed by its
 *   default cut, the typed list is the layout itself.
 * - **The fields typed by their defaults are asked each time**: whether one reads as cut depends
 *   on which defaults are being checked when it is asked (expansion/types.ts), so nothing of them
 *   is kept here but which fields those are. Once decided, their cut is one set too, the
 *   expansion's own entry, read in one read.
 * - Rejected: an entry of the cut layout. A cut's walk may check a default that reads this very
 *   layout, which would then be a cycle of entries where it finds the layout closed.
 * - Rejected: the cut list kept by the typed list and the set. Only a declaration with a field
 *   reported pays for a list of its own, and it got one on every read as it is.
 */

import { mappedItems } from '../../../../../foundation/structures/equality.ts';
import { memo } from '../../../../../foundation/structures/memo/index.ts';
import type { FieldedDeclaration } from '../../../../syntax/declarations/field-defaults.ts';
import type { DeclaredField } from '../../../../syntax/declarations/fields.ts';
import { withFieldType } from '../../../types/type/fields/field-projections.ts';
import type { FieldMember } from '../../../types/type/index.ts';
import { errorType } from '../../../types/type/primitives.ts';
import { isTypedByDefault, type TypeExpansion } from '../expansion/types.ts';

const defaulted = new WeakMap<readonly FieldMember[], readonly DeclaredField[]>();

/** The fields among `fields` typed by their defaults, kept by the list. */
function defaultedIn(fields: readonly FieldMember[]): readonly DeclaredField[] {
  return memo(defaulted, fields, () =>
    fields.flatMap((member) => {
      const field = member.declared?.node;
      return field?.kind === 'DeclaredField' && isTypedByDefault(field) ? [field] : [];
    }),
  );
}

export class CutFields {
  readonly #expansion: TypeExpansion;

  constructor(expansion: TypeExpansion) {
    this.#expansion = expansion;
  }

  /** `member` of `declaration`, typed: itself, or read as the error type where it is cut. */
  one(declaration: FieldedDeclaration, member: FieldMember): FieldMember {
    const field = member.declared?.node;
    return field !== undefined && this.#expansion.isEndless(declaration, field)
      ? withFieldType(member, errorType)
      : member;
  }

  /** `fields` of `declaration`, typed, each as `one` reads it: the very list where none is cut. */
  of(declaration: FieldedDeclaration, fields: readonly FieldMember[]): readonly FieldMember[] {
    const anyCut =
      this.#expansion.isPast(declaration) ||
      this.#expansion.endlessWritten(declaration).size > 0 ||
      this.#expansion.anyEndlessDefaulted(declaration, defaultedIn(fields));
    return anyCut ? mappedItems(fields, (member) => this.one(declaration, member)) : fields;
  }
}
