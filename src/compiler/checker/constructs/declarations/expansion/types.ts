/**
 * Generic types that would need endlessly many instantiations (§8.1): `struct W<T>` with a field of
 * type `W<(T,)>?` makes `W<Int>`, `W<(Int,)>` and so on without end.
 *
 * The expansion graph (edges.ts) takes its edges from fields here: each generic struct or enum a
 * field's type names, at any depth, gives that type's parameters arguments built from the declaring
 * type's own. A field cut from the graph is reported where its declaration's layout is made, once,
 * and the layout reads its type as the error type (constructs/declarations/layout/index.ts), so
 * every walk over types meets finitely many instantiations.
 *
 * Finitely many may still be more than a build makes: `W0`..`W24`, each naming the next at
 * `(T, T)` and at `Array<T>`, is 2^24 types under one `W0<Int>`, which every walk over the type
 * would visit. The types a declaration's fields name are counted with the calls reaching them
 * (closed-over-uses.ts, `usesOf`), and a field of a type past that budget naming a type its
 * own parameters are given to is cut as an endless one is (`isPast`), with no report here or at
 * the field: each place naming the type is refused (5146, noted-checks/).
 *
 * Fields are cut in two strata, so that whether a field is cut never depends on code that reads it:
 * - A field whose type is written is cut when it makes an expanding edge on a cycle of written
 *   fields: its type and its cut are known without checking any code, and a default may read it.
 * - A field typed by its default has its type once the default is checked, which may read written
 *   fields' layouts. With its edges added to what the first stratum leaves, it is cut when it lies
 *   on a cycle that grows, whichever field on the cycle expands: the cycle ends at it.
 *
 * Checking a default reads layouts, which ask for cuts, and a cut's walk checks the defaults it
 * meets, which may read a layout still open on the way to it. So a cut of the second stratum is
 * decided only outside defaults being checked to type what they give (`typingDefaults`) and other
 * cuts' walks, over the whole graph, checking every default on it: whether a field is cut, and what
 * is reported, never depends on what was asked first. Inside them, a field reads as cut when the
 * fields whose defaults are checked already make a growing cycle through it, which the whole graph
 * makes too; else as it is, though it may be cut once decided. A walk over types checks the fields
 * it reads, so it goes round a growing cycle at most once before the cycle is cut.
 */

import {
  sameItems,
  sameMembers,
  sameProperties,
} from '../../../../../foundation/structures/equality.ts';
import type { EntryTable } from '../../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import {
  type FieldedDeclaration,
  writtenFieldGroups,
} from '../../../../syntax/declarations/field-defaults.ts';
import type { DeclaredField, DeclaringField } from '../../../../syntax/declarations/fields.ts';
import type { Declaration, DeclarationPart } from '../../../../syntax/declarations/index.ts';
import { isDeclaredStruct } from '../../../../syntax/declarations/structs.ts';
import type { Invalid } from '../../../../syntax/tree/node.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { ownParametersOf } from '../../../rules/reach/index.ts';
import type { FieldMember, Type, TypeUse } from '../../../types/type/index.ts';
import { nominalsIn } from '../../../types/type/type-children.ts';
import { type ArgumentEdge, argumentEdges, endlessEdgesFrom, growingEdgesFrom } from './edges.ts';

interface FieldEdge extends ArgumentEdge {
  readonly declaration: FieldedDeclaration;
  readonly field: DeclaredField;
  /** The generic type the field names, whose own fields the graph follows next. */
  readonly reached: FieldedDeclaration;
}

type ExpansionSeams = Pick<
  CheckerContext,
  'entries' | 'resolveType' | 'moduleOf' | 'report' | 'typingDefaults' | 'isPastBudget'
>;

/**
 * Each field typed alone, before it may be cut, a default checked to type its field
 * (layout/index.ts); running while that default is checked.
 */
type FieldTypes = Pick<
  EntryTable<CheckerNote, DeclaredField, FieldMember, FieldedDeclaration>,
  'get' | 'computed' | 'running'
>;

/** How a walk of the second stratum reads the edges of a field typed by its default. */
type DefaultedEdges = (
  field: DeclaredField,
  declaration: FieldedDeclaration,
) => readonly FieldEdge[];

const sameEdges = sameItems<FieldEdge>(sameProperties);

export class TypeExpansion {
  readonly #checker: ExpansionSeams;
  readonly #fieldTypes: FieldTypes;
  /** Each declaration's edges from the fields whose types are written. */
  readonly #writtenEdges: EntryTable<CheckerNote, FieldedDeclaration, readonly FieldEdge[]>;
  /** The written fields each declaration cuts: the first stratum. */
  readonly #endless: EntryTable<CheckerNote, FieldedDeclaration, ReadonlySet<DeclaredField>>;
  /** The edges of each field typed by its default, once the default is checked. */
  readonly #defaultedEdges: EntryTable<
    CheckerNote,
    DeclaredField,
    readonly FieldEdge[],
    FieldedDeclaration
  >;
  /**
   * Whether a field typed by its default is cut: the second stratum. Each field walks from its own
   * edges.
   */
  readonly #cut: EntryTable<CheckerNote, DeclaredField, boolean, FieldedDeclaration>;
  /**
   * The fields typed by their defaults each declaration cuts: the second stratum whole, in one
   * read, as a layout read once for each field asks it.
   */
  readonly #cutDefaulted: EntryTable<CheckerNote, FieldedDeclaration, ReadonlySet<DeclaredField>>;

  constructor(checker: ExpansionSeams, fieldTypes: FieldTypes) {
    this.#checker = checker;
    this.#fieldTypes = fieldTypes;
    this.#writtenEdges = checker.entries.table({
      name: 'field edges',
      compute: (declaration) =>
        this.#edgesOf(declaration, writtenFieldsOf(declaration), this.#writtenType),
      equal: sameEdges,
    });
    this.#endless = checker.entries.table({
      name: 'endless fields',
      compute: (declaration) =>
        this.#reported(
          declaration,
          endlessEdgesFrom([declaration], (each) => this.#writtenEdges.get(each), reachedBy),
        ),
      equal: sameMembers,
    });
    this.#defaultedEdges = checker.entries.table({
      name: 'defaulted field edges',
      compute: (field, declaration) =>
        this.#edgesOf(declaration, [field], this.#defaultedType(declaration)),
      equal: sameEdges,
    });
    this.#cut = checker.entries.table({
      name: 'cut defaulted field',
      compute: (field, declaration) => this.#cutField(declaration, field),
    });
    this.#cutDefaulted = checker.entries.table({
      name: 'cut defaulted fields',
      compute: (declaration) =>
        new Set(
          defaultedFieldsOf(declaration).filter((field) => this.#cut.get(field, declaration)),
        ),
      equal: sameMembers,
    });
  }

  /**
   * Whether `field` of `declaration` is cut from the graph, which reports it once; while defaults
   * are checked or a cut walks, whether the defaults checked already cut a field typed by its own,
   * reaching no default still to check (the entries' order-dependent reads, entries/index.ts).
   */
  isEndless(declaration: FieldedDeclaration, field: DeclaringField): boolean {
    if (field.kind !== 'DeclaredField') {
      return false;
    }
    if (this.isPast(declaration) && this.#cutPast(declaration, field)) {
      return true;
    }
    if (!isTypedByDefault(field)) {
      return this.endlessWritten(declaration).has(field);
    }
    return this.#deciding()
      ? this.#cutSoFar(declaration, field)
      : this.#cut.get(field, declaration);
  }

  /**
   * Whether any of `fields` of `declaration`, each typed by its default, is cut, as `isEndless`
   * answers each: once decided, off the second stratum whole.
   */
  anyEndlessDefaulted(declaration: FieldedDeclaration, fields: readonly DeclaredField[]): boolean {
    if (fields.length === 0) {
      return false;
    }
    if (this.#deciding()) {
      return fields.some((field) => this.#cutSoFar(declaration, field));
    }
    const cut = this.#cutDefaulted.get(declaration);
    return cut.size > 0 && fields.some((field) => cut.has(field));
  }

  /**
   * The declared types the fields of `declaration` name once the cuts above are decided, each an
   * instantiation the budget counts (closed-over-uses.ts); a cut field names none.
   */
  usesOf(declaration: FieldedDeclaration): readonly TypeUse[] {
    const endless = this.#endless.get(declaration);
    const written = writtenFieldsOf(declaration).filter((field) => !endless.has(field));
    const defaulted = defaultedFieldsOf(declaration).filter(
      (field) => !this.#cut.get(field, declaration),
    );
    return [
      ...this.#usesOf(declaration, written, this.#writtenType),
      ...this.#usesOf(declaration, defaulted, this.#defaultedType(declaration)),
    ].map(({ use }) => use);
  }

  /** The type a field writes, and the one a field of `declaration` takes from its default. */
  readonly #writtenType = (field: DeclaredField, module: ModuleId): Type | undefined =>
    field.type === undefined ? undefined : this.#checker.resolveType(module, field.type);
  readonly #defaultedType = (declaration: FieldedDeclaration) => (field: DeclaredField) =>
    this.#fieldTypes.get(field, declaration).type;

  /**
   * Whether the types the fields of `declaration` reach are past the budget (§8.1), so each field
   * naming one is cut as an endless one is, and every use of the type is refused where it is
   * written (noted-checks/). While the second stratum is decided it reads as within: counting
   * checks the defaults, which read this layout. Nothing derives that answer, so no walk made
   * then is bounded by the budget, only by the cycles the endless cut breaks.
   */
  isPast(declaration: FieldedDeclaration): boolean {
    return !this.#deciding() && this.#checker.isPastBudget(declaration);
  }

  /** Whether `field` of `declaration`, a type past the budget, names a type its own are given to. */
  #cutPast(declaration: FieldedDeclaration, field: DeclaredField): boolean {
    const edges = isTypedByDefault(field)
      ? this.#defaultedEdges.get(field, declaration)
      : this.#writtenEdges.get(declaration);
    return edges.some((edge) => edge.field === field);
  }

  /** Whether the second stratum is being decided: a default typing its field, or a cut walking. */
  #deciding(): boolean {
    return this.#checker.typingDefaults() || this.#cut.anyRunning();
  }

  /** Whether the defaults checked so far cut `field`, typed by its own, checking none. */
  #cutSoFar(declaration: FieldedDeclaration, field: DeclaredField): boolean {
    const checked: DefaultedEdges = (each, owner) => this.#checkedEdges(each, owner);
    return this.#grows(field, checked(field, declaration), checked);
  }

  /**
   * The fields of `declaration` whose types are written that are cut, each reported once: the first
   * stratum whole, in one read.
   */
  endlessWritten(declaration: FieldedDeclaration): ReadonlySet<DeclaredField> {
    return this.#endless.get(declaration);
  }

  /** Whether `field`, typed by its default, lies on a cycle that grows; reported once if so. */
  #cutField(declaration: FieldedDeclaration, field: DeclaredField): boolean {
    const own = this.#defaultedEdges.get(field, declaration);
    const cut = this.#grows(field, own, (each, owner) => this.#defaultedEdges.get(each, owner));
    if (cut) {
      this.#reported(declaration, own);
    }
    return cut;
  }

  /**
   * Whether `field`, making the edges `own`, lies on a cycle that grows among what the first
   * stratum leaves and the edges `defaulted` reads.
   */
  #grows(field: DeclaredField, own: readonly FieldEdge[], defaulted: DefaultedEdges): boolean {
    const edgesOf = (node: FieldedDeclaration | DeclaredField) =>
      node.kind === 'DeclaredField' ? own : this.#strataEdges(node, defaulted);
    return growingEdgesFrom([field], edgesOf, reachedBy).some((edge) => edge.field === field);
  }

  /** The edges the second stratum reads: what the first leaves, and the defaulted fields'. */
  #strataEdges(declaration: FieldedDeclaration, defaulted: DefaultedEdges): readonly FieldEdge[] {
    const endless = this.#endless.get(declaration);
    return [
      ...this.#writtenEdges.get(declaration).filter(({ field }) => !endless.has(field)),
      ...defaultedFieldsOf(declaration).flatMap((field) => defaulted(field, declaration)),
    ];
  }

  /**
   * The edges of `field` if its default is checked already, checking none; else none (the
   * entries' order-dependent reads, entries/index.ts).
   */
  #checkedEdges(field: DeclaredField, declaration: FieldedDeclaration): readonly FieldEdge[] {
    const checked =
      !this.#fieldTypes.running(field) && this.#fieldTypes.computed(field) !== undefined;
    return checked ? this.#defaultedEdges.get(field, declaration) : [];
  }

  /** The fields of `declaration` among `edges`, each reported. */
  #reported(
    declaration: FieldedDeclaration,
    edges: readonly FieldEdge[],
  ): ReadonlySet<DeclaredField> {
    const fields = new Set(
      edges.filter((edge) => edge.declaration === declaration).map((edge) => edge.field),
    );
    const module = this.#checker.moduleOf(declaration);
    for (const field of fields) {
      this.#checker.report(
        module,
        checkerDiagnostics.expandingType(field.name.span, declaration.name.text, field.name.text),
      );
    }
    return fields;
  }

  /** The edges `fields` of `declaration` make, each typed by `typeOf`. */
  #edgesOf(
    declaration: FieldedDeclaration,
    fields: readonly DeclaredField[],
    typeOf: (field: DeclaredField, module: ModuleId) => Type | undefined,
  ): readonly FieldEdge[] {
    const own = ownParametersOf(declaration);
    return this.#usesOf(declaration, fields, typeOf).flatMap(({ field, use }) => {
      const reached = use.entity.declaration;
      return argumentEdges(own, reached.typeParameters, use.arguments).map((edge) => ({
        ...edge,
        declaration,
        field,
        reached,
      }));
    });
  }

  /** The declared types `fields` of `declaration` name, at any depth, each typed by `typeOf`. */
  #usesOf(
    declaration: FieldedDeclaration,
    fields: readonly DeclaredField[],
    typeOf: (field: DeclaredField, module: ModuleId) => Type | undefined,
  ): readonly { readonly field: DeclaredField; readonly use: TypeUse }[] {
    const module = this.#checker.moduleOf(declaration);
    return fields.flatMap((field) =>
      typeUsesIn(typeOf(field, module)).map((use) => ({ field, use })),
    );
  }
}

/** Whether `declaration` declares a type with fields: a struct or an enum, never an extern's. */
export function isFielded(
  declaration: Declaration | DeclarationPart | Invalid,
): declaration is FieldedDeclaration {
  return (
    declaration.kind === 'EnumDeclaration' ||
    (declaration.kind !== 'Invalid' && isDeclaredStruct(declaration))
  );
}

/** The declared types with fields `type` names, at any depth; none of an extern's, which has none. */
export function typeUsesIn(type: Type | undefined): readonly TypeUse[] {
  return type === undefined
    ? []
    : nominalsIn(type).filter((use): use is TypeUse => isFielded(use.entity.declaration));
}

function reachedBy(edge: FieldEdge): FieldedDeclaration {
  return edge.reached;
}

/** Whether `field` takes its type from its default, writing none: the second stratum's fields. */
export function isTypedByDefault(field: DeclaredField): boolean {
  return field.type === undefined;
}

function writtenFieldsOf(declaration: FieldedDeclaration): readonly DeclaredField[] {
  return writtenFieldGroups(declaration).flatMap((row) =>
    row.fields.filter((field) => !isTypedByDefault(field)),
  );
}

function defaultedFieldsOf(declaration: FieldedDeclaration): readonly DeclaredField[] {
  return writtenFieldGroups(declaration).flatMap((row) => row.fields.filter(isTypedByDefault));
}
