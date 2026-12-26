/**
 * The entries programs lowered, kept for the programs after them, which take them over in place of
 * checking and lowering their bodies again: one layer holding what only the std decides, of the
 * programs over one std lowered for one build (std-lowering.ts), and over it a snapshot's, holding
 * what its own modules decide too (snapshot-lowering.ts).
 *
 * - **In layers:** a std entry serves every program of the process over that std; a library's
 *   serves the programs of one snapshot, its constants' calls, and goes with it, since a library's
 *   text changes under an editor. A snapshot's layer asks the std's for what it lacks, and hands it
 *   what only the std decides.
 * - **By key:** a function entry by its key (../instances/entry-keys.ts), a type entry by its table
 *   key, and every reference in either as one of the cache's own numbers for those keys, a
 *   constant's by its persisted text and a module's by its id, never as one program's number: a
 *   program takes an entry over renumbered its own way (definition/references.ts).
 * - **Only what its layer decides, and closed:** a program offers the std's layer only entries
 *   lowered from a std module whose key spells nothing but the std's, and a snapshot's any other
 *   another of its programs would lower alike (kept-reuse.ts); among those, one is kept only when
 *   a program taking it over can number every function and type it asks for (`keptOwners`): each
 *   kept too, since a program can't lower an entry from a key alone, which carries none of the
 *   checker's objects lowering reads, or, in a snapshot's layer, kept with the object its
 *   checker made of it (`made`), which a program of that snapshot lowers or lays out itself, as an
 *   `any` type, whose variants are each program's own.
 * - **Written once:** each kept function entry has a slot for its JavaScript
 *   (definition/run/written-functions.ts), which the programs holding it hand to what writes them.
 * - **Taken over as lowered:** a program taking an entry over asks for the set lowering it asked
 *   for (../requests.ts), so its tables hold everything lowering the entry itself would have put
 *   there, and, as a Definition never shows the order lowering went in, it is the one the program
 *   gets with nothing kept. An entry is kept before folding shares it (../folding/), so it names
 *   no dictionary.
 */

import { z } from 'zod';
import { encodeJson } from '../../../../definition/formats/codec.ts';
import { keyNumberOf } from '../../../../definition/keys/key-numbers.ts';
import { type Renumbering, renumbered } from '../../../../definition/references.ts';
import type { WrittenSlot } from '../../../../definition/run/written-functions.ts';
import type { FunctionId, TypeId } from '../../../../definition/table-ids.ts';
import { type TypeDefinition, typeDefinition } from '../../../../definition/tables/types.ts';
import { value } from '../../../../definition/values/on-disk.ts';
import type { Value } from '../../../../definition/values/values.ts';
import { addToGroup } from '../../../../foundation/structures/collections/groups.ts';
import { FirstMetNumbering } from '../../../../foundation/structures/first-met.ts';
import { nodesReachedFrom } from '../../../../foundation/structures/graphs/reachable.ts';
import { memo } from '../../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import type { Type } from '../../../checker/types/type/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { LoweredEntry } from '../entries.ts';
import { type UnfoldedFunction, unfoldedFunction } from '../folding/unfolded.ts';
import type { FamilyMember } from '../function-table.ts';
import type { CleanQuestion, RequestKind, RequestOwner, TableRequest } from '../requests.ts';
import type { VariantRead } from '../type-table/index.ts';

/** How a kept entry's references move between a program's numbers and the cache's. */
type KeptRenumbering = Required<Pick<Renumbering, RequestKind>>;

/** An entry as lowering left it, with what lowering it asked of the tables and the clean check. */
export interface Lowered<Entry> {
  readonly definition: Entry;
  readonly requests: readonly TableRequest[];
  readonly questions: readonly CleanQuestion[];
}

/** A function entry as lowering left it, with its family, if any. */
export interface LoweredFunction extends Lowered<UnfoldedFunction> {
  /** Its family (`EntryIdentity.body`); none for a body of its own. */
  readonly family: FamilyMember | undefined;
  /**
   * What it was lowered from, its checker's own object, which a snapshot's layer keeps for the
   * programs of that checker; the std's, outliving every checker, keeps none.
   */
  readonly entry: LoweredEntry | undefined;
  /**
   * What its lowering read of `any` types' variants, which are each program's own (type-table/
   * `VariantRead`), and what tells apart the versions of one entry those answered otherwise for;
   * none for an entry reading none, which every program lowers alike.
   */
  readonly variants:
    | { readonly reads: readonly VariantRead[]; readonly version: string }
    | undefined;
}

/**
 * A function entry a layer keeps: as lowering left it, keyed, with where its code is kept written,
 * by its key's number, as a Definition names it (definition/keys/key-numbers.ts).
 */
interface KeptLowered extends LoweredFunction {
  readonly written: KeptCode;
}

/** Where a kept function entry's code is kept written, with the number of the entry's key. */
export interface KeptCode {
  readonly number: bigint;
  readonly slot: WrittenSlot;
}

/** A kept entry, as the layer keeping it hands it to a program. */
export interface Kept<Entry> {
  /** The questions its lowering put to the clean check, in order. */
  readonly questions: readonly CleanQuestion[];
  /** Whether what lowering it read is logged (lowering-reads.ts): a snapshot's is, the std's reads no text an edit changes. */
  readonly logged: boolean;
  /** The entry, numbered by `numbering` once it asked again for what it asked. */
  readonly adopted: (numbering: KeyNumbering) => Entry;
}

/** A kept function entry. */
export interface KeptFunction
  extends Kept<UnfoldedFunction>,
    Pick<KeptLowered, 'family' | 'entry' | 'written'> {}

/** How a program numbers what the entries it lowered refer to: each number's key. */
interface ProgramKeys {
  readonly function: (index: FunctionId) => string;
  readonly type: (index: TypeId) => string;
  readonly constant: (index: number) => Value;
  readonly module: (index: number) => ModuleId;
}

/** How a program numbers a key, asking its tables for what it lacks. */
export interface KeyNumbering {
  readonly function: (key: string) => FunctionId;
  readonly type: (key: string) => TypeId;
  readonly constant: (contents: Value) => number;
  readonly module: (id: ModuleId) => number;
}

/** What a program lowered that one layer decides, as that layer may keep it. */
export interface OfferedEntries {
  readonly keys: ProgramKeys;
  /** Its entries the layer decides (kept-reuse.ts), by index. */
  readonly functions: ReadonlyMap<FunctionId, LoweredFunction>;
  /** Its type entries the layer decides, by index. */
  readonly types: ReadonlyMap<TypeId, Lowered<TypeDefinition>>;
  /** Whether an entry of the layer may ask for the module at `index`. */
  readonly admitsModule: (index: number) => boolean;
  /**
   * What the program's checker made each function and type entry of, where it lowered or laid one
   * out from such an object: what a snapshot's layer keeps of an entry it doesn't keep (the
   * banner). None for the std's layer, which outlives every checker.
   */
  readonly made?: MadeOf<number>;
}

/** The checker's object of each function or type entry, by what names the entry. */
interface MadeOf<Name> {
  readonly function: (name: Name) => LoweredEntry | undefined;
  readonly type: (name: Name) => Type | undefined;
}

/** The kept entries of one layer (the banner). */
export class KeptEntries {
  /** The layer this one is over, which it asks for what it lacks; none for the std's. */
  readonly over: KeptEntries | undefined;
  /** Keys of each kind, each numbered the first time the cache meets it. */
  readonly #ids = {
    function: new FirstMetNumbering<string>(),
    type: new FirstMetNumbering<string>(),
    constant: new FirstMetNumbering<string>(),
    module: new FirstMetNumbering<ModuleId>(),
  };
  /** Each kept constant's value, by its id, referring by the cache's numbers. */
  readonly #constants: { readonly contents: Value }[] = [];
  readonly #functions = new Map<string, KeptLowered>();
  /** The kept entries reading `any` types' variants, by key: each version, by what tells it apart. */
  readonly #readers = new Map<string, Map<string, KeptLowered>>();
  readonly #types = new Map<string, Lowered<TypeDefinition>>();
  /** What the snapshot's checker made each entry a kept one asks for of, by key (`OfferedEntries.made`). */
  readonly #made = { function: new Map<string, LoweredEntry>(), type: new Map<string, Type>() };

  /**
   * What this layer's checker made the entry `key` names of, for a program taking over an entry
   * asking for it to lower or lay out itself; none where a kept entry never asked for it so.
   */
  readonly made: MadeOf<string> = {
    function: (key) => this.#made.function.get(key),
    type: (key) => this.#made.type.get(key),
  };

  constructor(over?: KeptEntries) {
    this.over = over;
  }

  /**
   * The function entry kept under `key`, here or in a layer beneath, if any: one reading no `any`
   * type's variants, which every program takes over alike.
   */
  function(key: string): KeptFunction | undefined {
    const kept = this.#functions.get(key);
    return kept === undefined ? this.over?.function(key) : this.#handed(kept);
  }

  /**
   * The versions kept under `key` of an entry reading `any` types' variants, each with what it read
   * of them: a program takes over the one its own types answer alike for.
   */
  versions(key: string): readonly (KeptFunction & { readonly reads: readonly VariantRead[] })[] {
    return [...(this.#readers.get(key)?.values() ?? [])].map((kept) => ({
      ...this.#handed(kept),
      reads: kept.variants?.reads ?? [],
    }));
  }

  #handed(kept: KeptLowered): KeptFunction {
    return {
      family: kept.family,
      entry: kept.entry,
      written: kept.written,
      questions: kept.questions,
      logged: this.over !== undefined,
      adopted: (numbering) => this.#adopted(unfoldedFunction, kept, numbering),
    };
  }

  /** The type entry kept under the table key `key`, here or in a layer beneath, if any. */
  type(key: string): Kept<TypeDefinition> | undefined {
    const kept = this.#types.get(key);
    return kept === undefined
      ? this.over?.type(key)
      : {
          questions: kept.questions,
          logged: this.over !== undefined,
          adopted: (numbering) => this.#adopted(typeDefinition, kept, numbering),
        };
  }

  #adopted<Entry>(schema: z.ZodType<Entry>, kept: Lowered<Entry>, numbering: KeyNumbering): Entry {
    const fromKeys = this.#fromKeys(numbering);
    for (const { kind, index } of kept.requests) {
      fromKeys[kind](index);
    }
    return renumbered(schema, kept.definition, fromKeys);
  }

  #fromKeys(numbering: KeyNumbering): KeptRenumbering {
    const ids = this.#ids;
    const references = {
      function: (id: number) => numbering.function(ids.function.keyOf(id)),
      type: (id: number) => numbering.type(ids.type.keyOf(id)),
      module: (id: number) => numbering.module(ids.module.keyOf(id)),
    };
    const constant = (id: number) =>
      numbering.constant(
        renumbered(
          value,
          (this.#constants[id] ?? unreachable('No constant is kept so.')).contents,
          references,
        ),
      );
    return { ...references, constant };
  }

  /**
   * Keeps each of `lowered`'s entries whose every function and type asked for is kept too, here or
   * beneath. One kept already stays: a program lowers one another kept meanwhile, a constant's
   * call computed while the first was lowered. Gives where each function entry now kept here, its
   * own or the one kept before it, has its code kept written.
   */
  keep(lowered: OfferedEntries): readonly KeptCode[] {
    const written: KeptCode[] = [];
    const kept = keptOwners(lowered, (owner) => this.#keeps(owner, lowered.keys));
    const toKeys = this.#toKeys(lowered.keys);
    const keyed = <Entry>(schema: z.ZodType<Entry>, entry: Lowered<Entry>) => ({
      definition: renumbered(schema, entry.definition, toKeys),
      requests: entry.requests.map(({ kind, index }) => ({ kind, index: toKeys[kind](index) })),
      questions: entry.questions,
    });
    for (const [index, function_] of lowered.functions) {
      const key = lowered.keys.function(index);
      const { variants } = function_;
      const versions =
        variants === undefined
          ? this.#functions
          : memo(this.#readers, key, () => new Map<string, KeptLowered>());
      const version = variants?.version ?? key;
      if (kept.has(ownerKey({ kind: 'function', index }))) {
        const held = memo(versions, version, () => {
          this.#keepMade(lowered, function_.requests);
          return {
            ...keyed(unfoldedFunction, function_),
            family: function_.family,
            entry: function_.entry,
            variants,
            written: { number: keyNumberOf(key), slot: { written: undefined } },
          };
        });
        written.push(held.written);
      }
    }
    for (const [index, type] of lowered.types) {
      const key = lowered.keys.type(index);
      // A program lays out a type kept already where its own code asks for it, not a kept entry.
      if (kept.has(ownerKey({ kind: 'type', index })) && !this.#types.has(key)) {
        this.#keepMade(lowered, type.requests);
        this.#types.set(key, keyed(typeDefinition, type));
      }
    }
    return written;
  }

  /** Keeps what `lowered`'s checker made each function and type among `requests` of, by key. */
  #keepMade({ made, keys }: OfferedEntries, requests: readonly TableRequest[]): void {
    for (const { kind, index } of requests) {
      if (kind === 'function') {
        const entry = made?.function(index);
        if (entry !== undefined) {
          this.#made.function.set(keys.function(index), entry);
        }
      } else if (kind === 'type') {
        const type = made?.type(index);
        if (type !== undefined) {
          this.#made.type.set(keys.type(index), type);
        }
      }
    }
  }

  /** Whether the entry `owner` is numbered for in a program is kept already, here or beneath. */
  #keeps(owner: RequestOwner, keys: ProgramKeys): boolean {
    return owner.kind === 'function'
      ? this.function(keys.function(owner.index)) !== undefined
      : this.type(keys.type(owner.index)) !== undefined;
  }

  #toKeys(keys: ProgramKeys): KeptRenumbering {
    const ids = this.#ids;
    const references = {
      function: (index: number) => ids.function.numberOf(keys.function(index)),
      type: (index: number) => ids.type.numberOf(keys.type(index)),
      module: (index: number) => ids.module.numberOf(keys.module(index)),
    };
    const constant = (index: number) => {
      const keyed = renumbered(value, keys.constant(index), references);
      const id = ids.constant.numberOf(encodeJson(z.encode(value, keyed)));
      this.#constants[id] = { contents: keyed };
      return id;
    };
    return { ...references, constant };
  }
}

/**
 * The entries of `lowered` to keep, by `ownerKey`: each one asking only for modules its layer
 * admits and for functions and types kept already (`keeps`), kept with it, or made of an object
 * its layer keeps (`OfferedEntries.made`).
 */
function keptOwners(
  lowered: OfferedEntries,
  keeps: (owner: RequestOwner) => boolean,
): ReadonlySet<string> {
  const offered = offeredOwners(lowered);
  /** Whether `request` alone keeps its owner out: it asks for what the layer's programs may lack. */
  const blocks = (request: TableRequest) => {
    const asked = askedOwner(request);
    return asked === undefined
      ? request.kind === 'module' && !lowered.admitsModule(request.index)
      : !(
          offered.has(ownerKey(asked)) ||
          keeps(asked) ||
          lowered.made?.[asked.kind](asked.index) !== undefined
        );
  };
  const askedBy = new Map<string, string[]>();
  const blocked: string[] = [];
  for (const [owner, requests] of offered) {
    if (requests.some(blocks)) {
      blocked.push(owner);
    }
    for (const asked of requests.map(askedOwner)) {
      if (asked !== undefined && offered.has(ownerKey(asked))) {
        addToGroup(askedBy, ownerKey(asked), owner);
      }
    }
  }
  const dropped = nodesReachedFrom(blocked, (owner) => askedBy.get(owner) ?? []);
  return new Set([...offered.keys()].filter((owner) => !dropped.has(owner)));
}

/** Each entry `lowered` offers, by `ownerKey`, with what it asked for. */
function offeredOwners(lowered: OfferedEntries): ReadonlyMap<string, readonly TableRequest[]> {
  const offered = new Map<string, readonly TableRequest[]>();
  for (const [index, { requests }] of lowered.functions) {
    offered.set(ownerKey({ kind: 'function', index }), requests);
  }
  for (const [index, { requests }] of lowered.types) {
    offered.set(ownerKey({ kind: 'type', index }), requests);
  }
  return offered;
}

/** The entry `request` asks for, where it is a function or a type, which must be kept with it. */
function askedOwner({ kind, index }: TableRequest): RequestOwner | undefined {
  return kind === 'function' || kind === 'type' ? { kind, index } : undefined;
}

/** One key per request owner, as `keptOwners` tells them apart. */
function ownerKey({ kind, index }: RequestOwner): string {
  return `${kind}:${String(index)}`;
}
