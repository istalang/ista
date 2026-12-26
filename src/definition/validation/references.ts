/**
 * Where a Definition refers into its own tables, in a table or in code: every index lands in its
 * table, a register in its frame and a label in its code, and no constant or annotation holds a
 * handle, which names a heap object of a running instance (../values/values.ts).
 *
 * - **The schema's walk finds every reference** (../references.ts), so one a table or an
 *   instruction comes to hold is checked as it is declared; nothing here lists where they sit.
 *   What is listed is words: an issue names its place from the walk's path (`words`).
 * - An entry named with no dictionary (an instance reference's `entry`, any entry code names, a
 *   closure carrying none) is one no instances share: a shared entry reads its dictionary from the
 *   closure it runs as, so one called without it would take a real argument for it (a shared
 *   extern's native, last).
 * - Bytes are read without their zod schema (../definition.ts), so an index may be negative too.
 * - Values are handed over whole and walked on a stack of their own: a constant nests as deep as
 *   a value may, deeper than the walk may recurse.
 */

import { pushAll } from '../../foundation/structures/collections/stack.ts';
import { type ReferenceKind, renumbered, tableKinds } from '../references.ts';
import type { Dictionary } from '../tables/dictionaries.ts';
import type { CodeFunction } from '../tables/functions.ts';
import { type Definition, tables } from '../tables/index.ts';
import type { InstanceReference } from '../tables/instance-reference.ts';
import { type CompositeValue, childValues, isComposite, type Value } from '../values/values.ts';

/** The issue of `index` outside a table of `size` (`of` names it), or undefined where it lands. */
export function outsideIssue(
  what: string,
  index: number,
  size: number,
  of = 'table',
): string | undefined {
  return index < 0 || index >= size
    ? `${what} ${String(index)} is outside the ${of}'s ${String(size)}.`
    : undefined;
}

/** The entries instances share: those a dictionary is of (definition.md, "Dictionaries"). */
export function sharedEntriesOf({ dictionaries }: Definition): ReadonlySet<number> {
  return new Set(dictionaries.map((each) => each.function));
}

/** The issue of naming entry `index` with no dictionary, where instances share it. */
function sharedEntryIssue(index: number, shared: ReadonlySet<number>): string | undefined {
  return shared.has(index)
    ? `function ${String(index)} is shared by instances, named without a dictionary.`
    : undefined;
}

/**
 * The word an issue names each step of a path by, the steps' fields joined by dots: a field's, or
 * each item's of a list, `#` its index and a name in braces that field of it. A step with no word
 * adds none: what lies there is named by the steps around it that have one.
 */
const words: Readonly<Record<string, string>> = {
  types: 'type {#} ({name})',
  'types.arguments': 'argument',
  'types.fields': 'field {name}',
  'types.fields.annotations': 'annotation',
  'types.defaults': 'defaults',
  'types.variants': 'variant {name}',
  'types.variants.fields': 'field {name}',
  'types.variants.fields.annotations': 'annotation',
  'types.variants.defaults': 'defaults',
  'types.value': 'value',
  'types.dispose': 'dispose',
  'types.encoder': 'encoder',
  'types.type': 'aliased',
  functions: 'function {#} ({name})',
  'functions.module': 'module',
  'functions.body': 'body',
  'functions.annotations': 'annotation',
  'functions.registers': 'register {#}',
  'functions.parameters': 'parameter',
  'functions.result': 'result',
  'functions.instructions': 'at {#} ({kind})',
  constants: 'constant {#}',
  dictionaries: 'dictionary {#}',
  'dictionaries.function': 'function',
  'dictionaries.items': 'slot {#}',
  'dictionaries.items.items': 'pass {#}',
  'dictionaries.captures': 'capture {#}',
  starts: 'start {key}',
  'starts.target': "'s target",
  'starts.encode': "'s encoding",
  purpose: '',
  'purpose.jobServer': 'job server',
  'purpose.list': "tests' list",
  'purpose.run': "tests' runner",
  'purpose.suites': 'suite {title}',
};

/** The steps to a place in a Definition: each field's name, each item's index. */
export type Path = readonly (string | number)[];

/** Where `path` leads in `definition`, in an issue's words: the one way any check names a place. */
export function placeOf(definition: Definition, path: Path): string {
  const named: string[] = [];
  let fields = '';
  let at: unknown = definition;
  for (const [step, field] of path.entries()) {
    at = (at as Readonly<Record<string, unknown>>)[field];
    if (typeof field === 'string') {
      fields += fields === '' ? field : `.${field}`;
      const word = words[fields] ?? '';
      const item = (Array.isArray(at) ? at[Number(path[step + 1])] : at) as Readonly<
        Record<string, unknown>
      >;
      named.push(
        word.replace(/\{(?<of>#|\w+)\}/gu, (_, of: string) =>
          String(of === '#' ? path[step + 1] : item[of]),
        ),
      );
    }
  }
  // A word opening with an apostrophe is the one before's own: `start k's target`.
  return named
    .filter((word) => word !== '')
    .reduce((place, word) => place + (place === '' || word.startsWith("'") ? '' : ' ') + word, '');
}

/** The issue of an index outside the table of `definition` it is into, by the table's kind. */
function outsideOf(definition: Definition): ValueScope['outside'] {
  const sizes: Record<ReferenceKind, number> = {
    type: definition.types.length,
    function: definition.functions.length,
    module: definition.modules.length,
    constant: definition.constants.length,
    dictionary: definition.dictionaries.length,
  };
  return (table, index) => outsideIssue(table, index, sizes[table]);
}

/** Every way `definition`'s references break the rules above, each naming where; `shared` its shared entries. */
export function referenceIssues(
  definition: Definition,
  shared: ReadonlySet<number>,
): readonly string[] {
  const issues: string[] = [];
  const path: (string | number)[] = [];
  const outside = outsideOf(definition);
  /** What `found` says is wrong where the walk is, noted, with `given` handed back as it was. */
  const noted = <Given>(given: Given, ...found: readonly (string | undefined)[]): Given => {
    for (const issue of found) {
      if (issue !== undefined) {
        issues.push(`${placeOf(definition, path)}: ${issue}`);
      }
    }
    return given;
  };
  /** What `issue` finds in the code entry whose instructions the walk is in; `elsewhere`, in none's. */
  const inCode = (issue: (entry: CodeFunction) => string | undefined, elsewhere?: string) => {
    const [table, index, field] = path;
    const entry = table === 'functions' ? definition.functions[Number(index)] : undefined;
    return field === 'instructions' && entry?.kind === 'code' ? issue(entry) : elsewhere;
  };
  /** A register or a label lands in the code it is in, in its `of`; outside any, it names nothing. */
  const framed =
    (what: string, of: string, size: (entry: CodeFunction) => number) => (id: number) =>
      noted(
        id,
        inCode(
          (entry) => outsideIssue(what, id, size(entry), of),
          `${what} ${String(id)} is in no code entry.`,
        ),
      );
  renumbered(tables, definition, {
    path,
    ...Object.fromEntries(
      tableKinds.map((kind) => [kind, (id: number) => noted(id, outside(kind, id))]),
    ),
    function: (id) =>
      noted(
        id,
        outside('function', id),
        inCode(() => sharedEntryIssue(id, shared)),
      ),
    register: framed('register', 'frame', ({ registers }) => registers.length),
    label: framed('label', 'code', ({ instructions }) => instructions.length),
    instance: {
      reference: (reference) => noted(reference, ...instanceIssues(reference, outside, shared)),
      closure: (target) => target,
    },
    value: (value) =>
      noted(
        value,
        ...valueIssues(value, { outside, dictionaries: definition.dictionaries, shared }),
      ),
  });
  return issues;
}

/** What is wrong with what `reference` names: outside its table, or an entry instances share. */
function instanceIssues(
  reference: InstanceReference,
  outside: ValueScope['outside'],
  shared: ReadonlySet<number>,
): readonly (string | undefined)[] {
  return reference.kind === 'entry'
    ? [outside('function', reference.function), sharedEntryIssue(reference.function, shared)]
    : [outside('dictionary', reference.dictionary)];
}

/**
 * What checking a value reads: `outside` for its indices, the dictionaries its closures carry, and
 * the entries a closure carrying none may not run.
 */
interface ValueScope {
  readonly outside: (table: ReferenceKind, index: number) => string | undefined;
  readonly dictionaries: readonly Dictionary[];
  readonly shared: ReadonlySet<number>;
}

/** What `value` holds at any depth that breaks the rules above. */
function valueIssues(value: Value, scope: ValueScope): readonly (string | undefined)[] {
  const issues: (string | undefined)[] = [];
  const pending: Value[] = [value];
  for (let part = pending.pop(); part !== undefined; part = pending.pop()) {
    if (isComposite(part)) {
      issues.push(...ownIssues(part, scope));
      pushAll(pending, childValues(part));
    }
  }
  return issues;
}

/**
 * What `part` itself holds that breaks the rules above, its parts apart: a closure's entry, which
 * it keeps beside its dictionary to be called directly (definition.md, "Dictionaries"), is the
 * dictionary's own, and one carrying no dictionary runs an entry no instances share.
 */
function ownIssues(
  part: CompositeValue,
  { outside, dictionaries, shared }: ValueScope,
): readonly (string | undefined)[] {
  switch (part.kind) {
    case 'struct':
    case 'variant':
    case 'extern':
      return [outside('type', part.type)];
    case 'closure': {
      const { function: entry, dictionary } = part;
      if (dictionary === undefined) {
        return [outside('function', entry), sharedEntryIssue(entry, shared)];
      }
      const runs = dictionaries[dictionary]?.function;
      return [
        outside('dictionary', dictionary),
        runs === undefined || runs === entry
          ? undefined
          : `runs function ${String(entry)}, carrying dictionary ${String(dictionary)} of function ${String(runs)}.`,
      ];
    }
    case 'handle':
      return [`holds a handle, to object ${String(part.object)}.`];
    default:
      return [];
  }
}
