/**
 * A Definition's references into its own tables, functions, types, constants, modules and
 * dictionaries, an instruction's into its code entry, registers and labels, and a snapshot's to its
 * objects, found by walking a schema, where each kind has a schema of its own (table-ids.ts,
 * operands.ts), never by knowing its shapes: an instruction or a table field that comes to refer
 * to an entry is walked as it is declared. An instance reference (tables/instance-reference.ts)
 * and a closure value (values/on-disk.ts) are found by their schemas, so renaming an instance
 * renames both.
 *
 * - **The one way to find a reference:** renumbering, listing (`referencesIn`) and validation
 *   (validation/references.ts), which reads where each sits from the walk's `path`.
 * - **A value is entered or handed over:** entered, its references renumbered like any other's,
 *   unless `value` takes it whole, for a reader with a walk of its own: one that may not recurse as
 *   deep as a value nests (validation), or that reads more of a value than its references.
 * - **Compiled once per schema** and kept: a part whose schema holds no reference is passed on as it
 *   is, never visited. A recursive schema is taken to hold one.
 * - **Unchanged parts are shared:** an object or array is copied only where a reference inside it
 *   changes, and an absent optional field stays absent.
 * - **A union's value picks its branch** as a format's does (formats/branches.ts), so a union the
 *   codec can write is one this walks.
 */

import type { z } from 'zod';
import { branchChooser, discriminatorOf, unionBranches } from './formats/branches.ts';
import type { ZodSchema } from './formats/zod-schema.ts';
import { label, register } from './operands.ts';
import { constantId, dictionaryId, functionId, moduleId, objectId, typeId } from './table-ids.ts';
import { type InstanceReference, instanceReference } from './tables/instance-reference.ts';
import { closure, value as valueSchema } from './values/on-disk.ts';
import type { ClosureOf, Value } from './values/values.ts';

/** A kind of table a Definition refers into. */
export type ReferenceKind = 'function' | 'type' | 'constant' | 'module' | 'dictionary';

/** A kind of reference an instruction makes into its own code entry: a register, or a label. */
export type CodeReferenceKind = 'register' | 'label';

/** What a closure value runs: its entry, and its instance's dictionary where the entry is shared. */
export type ClosureTarget = Pick<ClosureOf<unknown>, 'function' | 'dictionary'>;

/** A reference a snapshot makes to one of its heap objects (table-ids.ts `objectId`). */
type HeapReferenceKind = 'object';

/**
 * The new number of each kind of reference, by its old one; a kind left out keeps its numbers.
 *
 * - An instance is renamed by `instance`, once its own references are renumbered, so one naming
 *   both `function` and `instance` renames an entry twice: a table's reference, and what a closure
 *   value runs, which carries the entry beside the dictionary.
 * - `value` takes each value whole, in place of the walk entering it (the banner).
 * - `path` is the walk's to keep: where it is in the value walked, each field's name and each
 *   item's index, so whatever it calls reads where the reference it is given sits.
 * - `rest` takes each reference into a table whose kind has no line and that `instance` doesn't
 *   rename: a reader moving a value into another program's tables refuses there, where a field
 *   added to its schema later would else keep the older program's number silently.
 */
export type Renumbering = {
  readonly [Kind in ReferenceKind | CodeReferenceKind | HeapReferenceKind]?: (id: number) => number;
} & {
  readonly instance?: {
    readonly reference: (reference: InstanceReference) => InstanceReference;
    readonly closure: (target: ClosureTarget) => ClosureTarget;
  };
  readonly value?: (value: Value) => Value;
  readonly path?: (string | number)[];
  readonly rest?: (kind: ReferenceKind, id: number) => number;
};

/** `value`, of `schema`, with each reference it holds renumbered by `renumbering`. */
export function renumbered<T>(schema: ZodSchema, value: T, renumbering: Renumbering): T {
  const walk = walkOf(schema);
  return walk === undefined ? value : (walk.visit(value, renumbering) as T);
}

/** A reference of kind `Kind`: into one of a Definition's tables, or into an instruction's entry. */
interface Reference<Kind> {
  readonly kind: Kind;
  readonly id: number;
}

/** Every kind of table a Definition refers into. */
export const tableKinds: readonly ReferenceKind[] = [
  'function',
  'type',
  'constant',
  'module',
  'dictionary',
];

/**
 * The references of `kinds` `value`, of `schema`, holds, in the order the walk meets them: those
 * into the Definition's tables unless told, or an instruction's into its code entry.
 */
export function referencesIn<Kind extends ReferenceKind | CodeReferenceKind = ReferenceKind>(
  schema: ZodSchema,
  value: unknown,
  kinds: readonly Kind[] = tableKinds as readonly Kind[],
): readonly Reference<Kind>[] {
  const references: Reference<Kind>[] = [];
  const noting = (kind: Kind) => (id: number) => {
    references.push({ kind, id });
    return id;
  };
  renumbered(schema, value, Object.fromEntries(kinds.map((kind) => [kind, noting(kind)])));
  return references;
}

/** How a part's value is walked, its references renumbered. */
interface Walk {
  visit: (value: unknown, renumbering: Renumbering) => unknown;
}

const referenceKinds = new Map<ZodSchema, ReferenceKind | CodeReferenceKind | HeapReferenceKind>([
  [functionId, 'function'],
  [typeId, 'type'],
  [constantId, 'constant'],
  [moduleId, 'module'],
  [dictionaryId, 'dictionary'],
  [register, 'register'],
  [label, 'label'],
  [objectId, 'object'],
]);

/** Each schema's walk, undefined where it holds no reference; one being compiled stands for itself. */
const walks = new Map<ZodSchema, Walk | undefined>();

function walkOf(schema: ZodSchema): Walk | undefined {
  if (walks.has(schema)) {
    return walks.get(schema);
  }
  const walk: Walk = { visit: (value) => value };
  walks.set(schema, walk);
  const compiled = compile(schema);
  walks.set(schema, compiled);
  if (compiled !== undefined) {
    walk.visit = compiled.visit;
  }
  return compiled;
}

function compile(schema: ZodSchema): Walk | undefined {
  const kind = referenceKinds.get(schema);
  if (kind !== undefined) {
    const table = (tableKinds as readonly string[]).includes(kind)
      ? (kind as ReferenceKind)
      : undefined;
    return {
      visit: (value, renumbering) => {
        const line = renumbering[kind];
        if (line !== undefined) {
          return line(value as number);
        }
        return table === undefined || renumbering.rest === undefined
          ? value
          : renumbering.rest(table, value as number);
      },
    };
  }
  const { def } = (schema as z.core.$ZodTypes)._zod;
  if (schema === instanceReference) {
    return renamedWalk(unionWalk(schema), (value, { reference }) =>
      reference(value as InstanceReference),
    );
  }
  if (schema === closure) {
    return renamedWalk(objectWalk(closure.shape), closureNamed);
  }
  if (schema === valueSchema) {
    const entered = unionWalk(schema);
    return {
      visit: (value, renumbering) =>
        renumbering.value === undefined
          ? (entered?.visit(value, renumbering) ?? value)
          : renumbering.value(value as Value),
    };
  }
  switch (def.type) {
    case 'object':
      return objectWalk(def.shape);
    case 'array':
      return arrayWalk(walkOf(def.element));
    case 'tuple':
      return tupleWalk(def.items.map(walkOf));
    case 'union':
      return unionWalk(schema);
    case 'optional':
      return optionalWalk(walkOf(def.innerType));
    case 'pipe':
      return walkOf(def.out);
    default:
      return undefined;
  }
}

function objectWalk(shape: Readonly<Record<string, ZodSchema>>): Walk | undefined {
  const fields = Object.entries(shape).flatMap(([name, type]) => {
    const walk = walkOf(type);
    return walk === undefined ? [] : [{ name, walk }];
  });
  if (fields.length === 0) {
    return undefined;
  }
  const visit = (value: unknown, renumbering: Renumbering) => {
    const object = value as Readonly<Record<string, unknown>>;
    let copy: Record<string, unknown> | undefined;
    for (const { name, walk } of fields) {
      const before = object[name];
      const after = before === undefined ? before : stepped(name, walk, before, renumbering);
      if (after !== before) {
        copy ??= { ...object };
        copy[name] = after;
      }
    }
    return copy ?? object;
  };
  return { visit };
}

/** `value`, the part at `step` of the one being walked, walked by `walk`. */
function stepped(step: string | number, walk: Walk, value: unknown, renumbering: Renumbering) {
  const { path } = renumbering;
  if (path === undefined) {
    return walk.visit(value, renumbering);
  }
  path.push(step);
  const after = walk.visit(value, renumbering);
  path.pop();
  return after;
}

/** `walk`, then, where an instance is renamed, `named`'s renaming of what it gave. */
function renamedWalk(
  walk: Walk | undefined,
  named: (value: unknown, instance: NonNullable<Renumbering['instance']>) => unknown,
): Walk {
  return {
    visit: (value, renumbering) => {
      const { instance, rest } = renumbering;
      if (instance === undefined) {
        return walk?.visit(value, renumbering) ?? value;
      }
      // What the instance names is `instance`'s to rename, so none of it is left to `rest`.
      return named(
        walk?.visit(value, rest === undefined ? renumbering : withoutRest(renumbering)) ?? value,
        instance,
      );
    },
  };
}

function withoutRest({ rest: _, ...named }: Renumbering): Renumbering {
  return named;
}

/** `value`, a closure, running what `closure` renames what it runs to. */
function closureNamed(value: unknown, { closure: named }: NonNullable<Renumbering['instance']>) {
  const before = value as ClosureOf<unknown>;
  const after = named({ function: before.function, dictionary: before.dictionary });
  if (after.function === before.function && after.dictionary === before.dictionary) {
    return before;
  }
  const { dictionary: _, ...rest } = before;
  return {
    ...rest,
    function: after.function,
    ...(after.dictionary === undefined ? {} : { dictionary: after.dictionary }),
  };
}

/** An optional's walk: what it holds walked as its own schema, so a reference keeps its identity. */
function optionalWalk(inner: Walk | undefined): Walk | undefined {
  return (
    inner && {
      visit: (value, renumbering) =>
        value === undefined ? value : inner.visit(value, renumbering),
    }
  );
}

function arrayWalk(element: Walk | undefined): Walk | undefined {
  if (element === undefined) {
    return undefined;
  }
  return { visit: (value, renumbering) => sameOr(value as unknown[], element, renumbering) };
}

function tupleWalk(items: readonly (Walk | undefined)[]): Walk | undefined {
  if (items.every((item) => item === undefined)) {
    return undefined;
  }
  return {
    visit: (value, renumbering) => {
      const tuple = value as readonly unknown[];
      const after = tuple.map((each, at) => {
        const walk = items[at];
        return walk === undefined ? each : stepped(at, walk, each, renumbering);
      });
      return after.every((each, at) => each === tuple[at]) ? tuple : after;
    },
  };
}

/** `values`, each walked by `walk`, or the same array where none changes. */
function sameOr(values: readonly unknown[], walk: Walk, renumbering: Renumbering): unknown {
  let copy: unknown[] | undefined;
  values.forEach((each, at) => {
    const after = stepped(at, walk, each, renumbering);
    if (after !== each) {
      copy ??= [...values];
      copy[at] = after;
    }
  });
  return copy ?? values;
}

function unionWalk(schema: ZodSchema): Walk | undefined {
  const branches = unionBranches<Walk | undefined>(schema, walkOf, undefined);
  if (branches.every(({ derived }) => derived === undefined)) {
    return undefined;
  }
  const chosen = branchChooser(branches, discriminatorOf(schema));
  return {
    visit: (value, renumbering) =>
      branches[chosen(value)]?.derived?.visit(value, renumbering) ?? value,
  };
}
