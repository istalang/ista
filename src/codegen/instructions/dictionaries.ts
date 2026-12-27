/**
 * A shared entry's dictionary in compiled code (definition/tables/dictionaries.ts), made and read
 * in this one module, so the names it goes by are spelled here alone.
 *
 * - **Made once:** the program makes every instance's closure and every dictionary's items as it
 *   is instantiated (`I`, `D`), so the run reads no table of them. Instances' closures are the
 *   run's (`instance`, runtime/run/compiled/instances.ts), so a closure a table names, a type's
 *   `dispose` or a start's encoder, is the one code holds. Dictionaries refer to each other in
 *   cycles, so every instance's closure is made before any item names one.
 * - **Read as it runs:** an entry reading a slot takes its own dictionary's items from the closure
 *   it runs as (`cl`), `d`, as it enters; an operand naming an instance reads a fixed instance's
 *   closure from `I`, a slot's from `d`, the running entry's own from `cl`.
 * - **The entry an instance runs** is derived, never stored beside its dictionary: a dictionary's
 *   own, the running entry for `own`, and for a slot the one entry every instance its items name
 *   runs, where there is one, so a call through it stays a direct call.
 */

import { operandsOf } from '../../definition/instructions/instruction.ts';
import type { Register } from '../../definition/operands.ts';
import type { FunctionId } from '../../definition/table-ids.ts';
import {
  type Dictionary,
  type DictionaryItem,
  type InstanceOperand,
  instanceEntry,
  isSlot,
  type SlotRead,
} from '../../definition/tables/dictionaries.ts';
import type { CodeFunction } from '../../definition/tables/functions.ts';
import type { Value } from '../../definition/values/values.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import { constantExpression, literal } from '../literal.ts';
import type { RegisterSpelling } from '../registers/names.ts';
import type { TableSpelling } from './entry-scope.ts';
import { builtInto, type HolderScope, holdsCounted } from './holders.ts';

/** The items of the dictionary the closure `closure` spells carries. */
export const itemsOf = (closure: string): string => `D[${closure}.dictionary]`;

/** The lines making `dictionaries`' instances, `I`, then their items, `D`, by dictionary and slot. */
export function dictionaryTableLines(
  dictionaries: readonly Dictionary[],
  constants: readonly Value[],
): readonly string[] {
  const entries = dictionaries.map((each) => each.function);
  const items = dictionaries.map(
    ({ items: each }) => `[${each.map((item) => itemExpression(item, constants)).join(', ')}]`,
  );
  return [`const I = instances(${literal(entries)});`, `const D = [${items.join(', ')}];`];
}

/**
 * `item` as code reads it from `d`: an index, a switch's order, a placement, a value, an instance's
 * closure, a type an extern's signature reads; a field loop's, each pass's item by the pass.
 */
function itemExpression(item: DictionaryItem, constants: readonly Value[]): string {
  switch (item.kind) {
    case 'field':
      return String(item.field);
    case 'passes':
      return `[${item.items.map((each) => itemExpression(each, constants)).join(', ')}]`;
    case 'type':
      return String(item.type);
    case 'variant':
      return String(item.variant);
    case 'targets':
      return literal(item.targets);
    case 'placement':
      return literal(item.placement);
    case 'constant':
      return constantExpression(constants, item.constant);
    case 'instance':
      return item.instance.kind === 'entry'
        ? `instance(${item.instance.function})`
        : `I[${item.instance.dictionary}]`;
    case 'signatureType':
      return literal(item.type);
    default:
      return item satisfies never;
  }
}

/** The line taking the running entry's dictionary, where some instruction of it reads a slot. */
export function dictionaryPrologue(entry: CodeFunction): readonly string[] {
  const reads = entry.instructions.some((each) => operandsOf(each).slots.length > 0);
  return reads ? [`  const d = ${itemsOf('cl')};`] : [];
}

/** What reading an instance operand in an entry takes: the entry's index and the dictionaries. */
export interface InstanceScope extends RegisterSpelling {
  readonly index: number;
  readonly dictionaries: readonly Dictionary[];
  readonly spell: Pick<TableSpelling, 'function' | 'dictionary'>;
}

/** The closure of a shared entry's instance, as code reads it, and the dictionary it carries. */
interface Carried {
  readonly closure: string;
  readonly dictionary: string;
}

/**
 * The instance an operand names, as code reads it: an entry code knows, with the closure it is
 * called with where the entry is shared; or only a closure, whose entry the run reads.
 */
export type InstanceRead =
  | { readonly kind: 'entry'; readonly entry: number; readonly carried: Carried | undefined }
  | { readonly kind: 'closure'; readonly carried: Carried };

export function instanceRead(scope: InstanceScope, operand: InstanceOperand): InstanceRead {
  switch (operand.kind) {
    case 'entry':
      return { kind: 'entry', entry: operand.function, carried: undefined };
    case 'instance': {
      const dictionary = scope.spell.dictionary(operand.dictionary);
      const entry = instanceEntry(scope.dictionaries, operand);
      return { kind: 'entry', entry, carried: { closure: `I[${dictionary}]`, dictionary } };
    }
    case 'own':
      return {
        kind: 'entry',
        entry: scope.index,
        carried: { closure: 'cl', dictionary: 'cl.dictionary' },
      };
    case 'slot': {
      const closure = slotRead(scope, operand);
      const carried = { closure, dictionary: `${closure}.dictionary` };
      const entry = slotEntryOf(scope.dictionaries, scope.index, operand.slot);
      return entry === undefined ? { kind: 'closure', carried } : { kind: 'entry', entry, carried };
    }
    default:
      return operand satisfies never;
  }
}

/**
 * A closure of the instance `operand` names, carrying the registers `captures` spells, built into
 * `dst` (`builtInto`).
 */
export function closureLiteral(
  scope: InstanceScope & HolderScope,
  operand: InstanceOperand,
  captures: string,
  dst: Register,
): string {
  const read = instanceRead(scope, operand);
  const entry =
    read.kind === 'entry' ? scope.spell.function(read.entry) : `${read.carried.closure}.function`;
  return read.carried === undefined
    ? `closure(${entry}, [${captures}]${builtInto(scope, dst)})`
    : `closure(${entry}, [${captures}], ${holdsCounted(scope, dst)}, ${read.carried.dictionary})`;
}

/** `operand` as code reads it: its fixed form as `fixed` spells it, or its slot's item. */
export function operandRead<Fixed>(
  scope: RegisterSpelling,
  operand: Fixed | SlotRead,
  fixed: (operand: Fixed) => string,
): string {
  return isSlot(operand) ? slotRead(scope, operand) : fixed(operand);
}

/** The item slot `read` of the running entry's dictionary holds, at the pass its counter holds. */
export function slotRead(scope: RegisterSpelling, { slot, pass }: SlotRead): string {
  return pass === undefined ? `d[${slot}]` : `d[${slot}][${scope.nameOf(pass)}]`;
}

/**
 * The one entry the instances at `slot` of `entry`'s dictionaries run, a pass's each, where they all
 * run one, so a call through the slot calls it directly; undefined where they differ.
 */
function slotEntryOf(
  dictionaries: readonly Dictionary[],
  entry: FunctionId,
  slot: number,
): FunctionId | undefined {
  const entries = new Set(
    dictionariesOf(dictionaries, entry).flatMap(({ items }) => {
      const item = items[slot];
      return (item?.kind === 'passes' ? item.items : [item]).map((each) =>
        each?.kind === 'instance'
          ? instanceEntry(dictionaries, each.instance)
          : unreachable('A slot of instances.'),
      );
    }),
  );
  const [only] = entries;
  return entries.size === 1 ? only : undefined;
}

const byEntry = new WeakMap<readonly Dictionary[], ReadonlyMap<FunctionId, Dictionary[]>>();

/** The dictionaries of `entry`'s instances. */
function dictionariesOf(
  dictionaries: readonly Dictionary[],
  entry: FunctionId,
): readonly Dictionary[] {
  const grouped = memo(byEntry, dictionaries, () =>
    Map.groupBy(dictionaries, (each) => each.function),
  );
  return grouped.get(entry) ?? [];
}
