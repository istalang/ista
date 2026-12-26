/**
 * A declaration's typed fields with the cut ones read as the error type (expansion/types.ts), kept
 * by what decides it: a layout is read about once for each field of its struct, so asking the cut
 * of every field on every read made a struct's check quadratic in its fields.
 *
 * - **The written fields' cut is one set** for the declaration, known without checking any code:
 *   the fields cut by it are kept by the typed list and that set, both answers of entries, so a
 *   read costs the one entry read that gives the set.
 * - **A field typed by its default is asked each time**: whether it reads as cut depends on which
 *   defaults are being checked when it is asked (expansion/types.ts), so nothing of it is kept.
 * - Rejected: an entry of the cut layout. A cut's walk may check a default that reads this very
 *   layout, which would then be a cycle of entries where today it finds the layout closed.
 */

import { memo } from '../../../../../foundation/structures/memo/index.ts';
import type { FieldedDeclaration } from '../../../../syntax/declarations/field-defaults.ts';
import type { DeclaredField } from '../../../../syntax/declarations/fields.ts';
import { withFieldType } from '../../../types/type/fields/field-projections.ts';
import type { FieldMember } from '../../../types/type/index.ts';
import { errorType } from '../../../types/type/primitives.ts';
import type { TypeExpansion } from '../expansion/types.ts';

/** Where a typed list's fields take their types: whether any is written, and those defaulted. */
interface FieldSources {
  readonly anyWritten: boolean;
  /** The positions of the fields typed by their defaults, with their nodes. */
  readonly defaulted: readonly { readonly index: number; readonly field: DeclaredField }[];
}

const sources = new WeakMap<readonly FieldMember[], FieldSources>();

function sourcesOf(fields: readonly FieldMember[]): FieldSources {
  return memo(sources, fields, () => {
    const declared = fields.flatMap((member, index) => {
      const field = member.declared?.node;
      return field?.kind === 'DeclaredField' ? [{ index, field }] : [];
    });
    return {
      anyWritten: declared.some(({ field }) => field.type !== undefined),
      defaulted: declared.filter(({ field }) => field.type === undefined),
    };
  });
}

export class CutFields {
  readonly #expansion: TypeExpansion;
  /** Each typed list with its written fields cut, by the set that cuts them. */
  readonly #written = new WeakMap<
    readonly FieldMember[],
    WeakMap<ReadonlySet<DeclaredField>, readonly FieldMember[]>
  >();

  constructor(expansion: TypeExpansion) {
    this.#expansion = expansion;
  }

  /** `fields` of `declaration`, typed, each field that is cut read as the error type. */
  of(declaration: FieldedDeclaration, fields: readonly FieldMember[]): readonly FieldMember[] {
    const { anyWritten, defaulted } = sourcesOf(fields);
    const written = anyWritten ? this.#writtenCut(declaration, fields) : fields;
    const cut = defaulted.filter(({ field }) => this.#expansion.isEndless(declaration, field));
    if (cut.length === 0) {
      return written;
    }
    const cutAt = new Set(cut.map(({ index }) => index));
    return written.map((member, index) => (cutAt.has(index) ? asCut(member) : member));
  }

  #writtenCut(
    declaration: FieldedDeclaration,
    fields: readonly FieldMember[],
  ): readonly FieldMember[] {
    const endless = this.#expansion.endlessWritten(declaration);
    const bySet = memo(this.#written, fields, () => new WeakMap());
    return memo(bySet, endless, () =>
      endless.size === 0
        ? fields
        : fields.map((member) => {
            const field = member.declared?.node;
            return field?.kind === 'DeclaredField' && endless.has(field) ? asCut(member) : member;
          }),
    );
  }
}

/** `member` cut: its type read as the error type. */
function asCut(member: FieldMember): FieldMember {
  return withFieldType(member, errorType);
}
