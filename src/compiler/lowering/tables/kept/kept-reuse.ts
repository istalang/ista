/**
 * A program's side of the kept entries (kept-entries.ts): numbering an entry another program kept,
 * in place of lowering it, and, once the program is lowered, offering each layer the entries it
 * lowered that the layer decides.
 *
 * - An entry asked for by key alone, as a kept entry asks for what it refers to, is always kept
 *   too, or made of an object its snapshot's layer keeps, which this program lowers or lays out
 *   itself: a layer keeps only what is closed so, and a key missing here is a bug that throws.
 * - **Only the std decides** an entry lowered from a std module whose key spells nothing but the
 *   std's, a conversion's included, which stands in the prelude whoever met it.
 * - **A snapshot decides** any other entry its programs lower alike, where the program's lowering
 *   keeps for a snapshot at all (a constant's call): one whose reads are logged
 *   (lowering-reads.ts), which a program taking it over reads again, and whose lowering did to the
 *   tables nothing a request doesn't say (`TableRequests.repeats`: a start listed for
 *   `runtime.keyOf`, flow/key-of-starts.ts, which std code never does). A program taking one over
 *   also puts the clean check its questions again (requests.ts).
 * - **An entry reading an `any` type's variants** (`LoweredHere.variantReads`) names each by its
 *   place among them, which are its program's own, so a snapshot keeps a version of it for each
 *   set of answers its reads got, and a program takes over the one its own `any` types answer
 *   alike for as the entry is written (`taken`), and again where they grew since. Asking adds the
 *   variants the entry's own lowering would add, in every version the same: its code names them.
 * - **No layer decides** an `any` type's entry, whose variants its program's conversions make, nor
 *   one whose key names it only within its program (`EntryIdentity.programLocal`): a side
 *   program's call, even of a std function. The std's layer keeps no entry asking for an `any`
 *   type at all, no program having it by its key alone.
 */

import type { WrittenSlot } from '../../../../definition/run/written-functions.ts';
import type { FunctionId, TypeId } from '../../../../definition/table-ids.ts';
import type { TypeDefinition, TypeReference } from '../../../../definition/tables/types.ts';
import type { Value } from '../../../../definition/values/values.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import type { CheckedClean } from '../../../checker/surface/declared/constants/constant-evaluator.ts';
import type { Type } from '../../../checker/types/type/index.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import { LoweredMistake, type LoweringChecker } from '../../declared-types.ts';
import { type EntryIdentities, identityOf, type LoweredEntry } from '../entries.ts';
import type { UnfoldedFunction } from '../folding/unfolded.ts';
import { type FunctionTable, type LoweredHere, unsettled } from '../function-table.ts';
import { type EntryKeys, entryKeysOf } from '../instances/entry-keys.ts';
import { type BodyOwner, ownerModule } from '../instances/index.ts';
import type { RequestOwner, TableRequests } from '../requests.ts';
import type { TypeTable } from '../type-table/index.ts';
import type {
  Kept,
  KeptEntries,
  KeptFunction,
  KeyNumbering,
  Lowered,
  LoweredFunction,
  OfferedEntries,
} from './kept-entries.ts';
import type { LoweringReads, ReadOwner } from './lowering-reads.ts';
import { namesOnlyStd } from './std-types.ts';

/** What a program's tables give the kept entries to read and write through. */
interface KeptReuseSeams {
  readonly checker: LoweringChecker;
  readonly identities: EntryIdentities;
  readonly functions: FunctionTable;
  readonly types: TypeTable;
  readonly requests: TableRequests;
  readonly reads: LoweringReads;
  /** The clean check the program's lowering asks; none for one of code checked beforehand. */
  readonly clean: CheckedClean | undefined;
  readonly constant: (contents: Value) => number;
  readonly moduleIndex: (module: ModuleId) => number;
}

/** The tables a Definition numbers by position, as `KeptReuse.offer` reads them. */
interface NumberedTables {
  readonly functionKeys: readonly string[];
  readonly modules: readonly { readonly id: ModuleId }[];
  readonly constants: readonly Value[];
}

/** The layer deciding an entry: the std's, or a snapshot's over it. */
type Layer = 'std' | 'snapshot';

export class KeptReuse {
  /** The layers the program takes entries over from: the std's, or a snapshot's over it. */
  readonly #kept: KeptEntries;
  readonly #seams: KeptReuseSeams;
  /** How a kept entry is numbered here: by key, asking for what it lacks. */
  readonly #keyNumbering: KeyNumbering;
  /** Where the code of each entry here that a layer keeps is kept written, by the entry's key. */
  readonly #slots = new Map<string, WrittenSlot>();

  constructor(kept: KeptEntries, seams: KeptReuseSeams) {
    this.#kept = kept;
    this.#seams = seams;
    this.#keyNumbering = {
      function: (key) => {
        const held = kept.function(key);
        return held === undefined
          ? seams.functions.index(key, kept.made.function(key) ?? notKept(key))
          : this.#adopted(key, held);
      },
      type: (key) => {
        const held = kept.type(key);
        return held === undefined
          ? entryNamed(seams.types.reference(kept.made.type(key) ?? notKept(key)), key)
          : seams.types.keyed(key, () => this.#takenOver({ kind: 'type', key }, held));
      },
      constant: seams.constant,
      module: seams.moduleIndex,
    };
  }

  /** The index of `entry`, keyed `key`: taken over where it is kept, else lowered here. */
  index(key: string, entry: LoweredEntry): FunctionId {
    const kept = this.#kept.function(key);
    return kept === undefined
      ? this.#seams.functions.index(key, entry)
      : this.#adopted(key, kept, entry);
  }

  /**
   * The index of the entry `key` names, taken over from `kept` in place of being lowered; `entry`
   * where lowering asked for it, not a kept entry's reference to it, which names the one its
   * snapshot kept it with.
   */
  #adopted(key: string, kept: KeptFunction, entry = kept.entry): FunctionId {
    return this.#seams.functions.adopt(key, { family: kept.family, entry }, () =>
      this.#functionTaken(key, kept),
    );
  }

  /** `kept`'s function entry, keyed `key`, taken over here (`#takenOver`), its slot this program's. */
  #functionTaken(key: string, kept: KeptFunction): UnfoldedFunction {
    const taken = this.#takenOver({ kind: 'function', key }, kept);
    this.#slots.set(key, kept.slot);
    return taken;
  }

  /**
   * The entry keyed `key` as a program of the snapshot kept it, reading of its `any` types' variants
   * what these tables answer alike, which asking them notes as read here; none where none was kept
   * so, `unsettled` where one was, but for other variants.
   */
  taken(key: string): UnfoldedFunction | typeof unsettled | undefined {
    const { types } = this.#seams;
    // Written anew, the entry is no longer the version it was taken over as.
    this.#slots.delete(key);
    const versions = this.#kept.versions(key);
    const kept = versions.find(({ reads }) => reads.every((read) => types.answersAlike(read)));
    if (kept === undefined) {
      return versions.length === 0 ? undefined : unsettled;
    }
    return this.#functionTaken(key, kept);
  }

  /**
   * `kept`'s entry, numbered here, once this program read what lowering it read and asked what it
   * asked: of the clean check, which may refuse it (`LoweredMistake`), then of the tables.
   */
  #takenOver<Entry>(owner: ReadOwner, kept: Kept<Entry>): Entry {
    const { reads, clean } = this.#seams;
    if (kept.logged && !reads.again(owner)) {
      unreachable(`${owner.key} is kept with no reads logged.`);
    }
    if (clean !== undefined) {
      for (const { asked, module, node } of kept.questions) {
        if (!clean[asked](module, node)) {
          throw new LoweredMistake('An entry taken over reaches a mistake checking reported.');
        }
      }
    }
    return kept.adopted(this.#keyNumbering);
  }

  /**
   * Offers each layer what this program lowered that the layer decides, and gives where the code
   * of each entry here that a layer keeps, taken over or kept now, is kept written, by its key.
   */
  offer(numbered: NumberedTables): ReadonlyMap<string, WrittenSlot> {
    const std = this.#kept.over ?? this.#kept;
    const kept = [std.keep(this.#offered('std', numbered))];
    if (this.#kept.over !== undefined) {
      kept.push(this.#kept.keep(this.#offered('snapshot', numbered)));
    }
    for (const [index, slot] of kept.flatMap((slots) => [...slots])) {
      this.#slots.set(entryAt(numbered.functionKeys, index), slot);
    }
    return this.#slots;
  }

  /** What this program lowered that `layer` decides. */
  #offered(layer: Layer, { functionKeys, modules, constants }: NumberedTables): OfferedEntries {
    const { checker, functions, types, requests } = this.#seams;
    const isStdModule = (index: number) => checker.isStd(modules[index]?.id);
    const keys = {
      function: (index: number) => entryAt(functionKeys, index),
      type: (index: number) => entryAt(types.keys, index),
      constant: (index: number) => entryAt(constants, index),
      module: (index: number) => entryAt(modules, index).id,
    };
    /** What `owner` asked, as its layer keeps it: the std's entries are asked no question again. */
    const asked = (owner: RequestOwner) => ({
      requests: requests.of(owner),
      questions: layer === 'std' ? [] : requests.questionsOf(owner),
    });
    const lowered = new Map<FunctionId, LoweredFunction>();
    for (const here of functions.loweredHere()) {
      if (this.#layerOf(here, isStdModule, keys.function(here.index)) === layer) {
        lowered.set(here.index, {
          definition: here.definition,
          family: here.family,
          entry: layer === 'std' ? undefined : here.entry,
          variants: this.#variantsOf(here),
          ...asked({ kind: 'function', index: here.index }),
        });
      }
    }
    const typeEntries = types.entries;
    const laidOut = new Map<number, Lowered<TypeDefinition>>();
    for (const [index, type] of types.made) {
      const definition = typeEntries[index];
      if (definition !== undefined && this.#typeLayer(index, type, keys.type(index)) === layer) {
        laidOut.set(index, { definition, ...asked({ kind: 'type', index }) });
      }
    }
    const made = {
      function: (index: FunctionId) => functions.entryAt(index),
      type: (index: TypeId) => types.typeAt(index),
    };
    return layer === 'std'
      ? { keys, functions: lowered, types: laidOut, admitsModule: isStdModule }
      : { keys, functions: lowered, types: laidOut, admitsModule: () => true, made };
  }

  /**
   * The layer deciding the entry laid out at `index` for `type`, keyed `key`: an `any` type's is no
   * layer's, laid out for none (`TypeTable.made`).
   */
  #typeLayer(index: TypeId, type: Type, key: string): Layer | undefined {
    if (namesOnlyStd(this.#seams.checker, type)) {
      return 'std';
    }
    return this.#snapshotKeeps({ kind: 'type', index }, key) ? 'snapshot' : undefined;
  }

  /** The layer deciding what `here`, keyed `key`, is; none where no layer does (the banner). */
  #layerOf(
    here: LoweredHere,
    isStdModule: (index: number) => boolean,
    key: string,
  ): Layer | undefined {
    const { entry, definition } = here;
    const identity = identityOf(this.#seams.identities, entry);
    if (identity.programLocal === true) {
      return undefined;
    }
    const byStd =
      here.variantReads.length === 0 &&
      isStdModule(definition.module) &&
      spellsOnlyStd(this.#seams.checker, (keys) => identity.identity(keys, entry));
    if (byStd) {
      return 'std';
    }
    return this.#snapshotKeeps({ kind: 'function', index: here.index }, key)
      ? 'snapshot'
      : undefined;
  }

  /** What `here` read of `any` types' variants, and what tells its version apart; none for no read. */
  #variantsOf({ variantReads: reads }: LoweredHere): LoweredFunction['variants'] {
    const { keys } = this.#seams.checker;
    const answers = reads.map((read) =>
      read.kind === 'variant'
        ? [keys.type(read.any), keys.type(read.member), read.variant]
        : [keys.type(read.any), read.names],
    );
    return reads.length === 0 ? undefined : { reads, version: JSON.stringify(answers) };
  }

  /** Whether a snapshot's layer may keep the entry `owner`, keyed `key`, as lowered here. */
  #snapshotKeeps(owner: RequestOwner, key: string): boolean {
    const { requests, reads } = this.#seams;
    return requests.repeats(owner) && reads.again({ kind: owner.kind, key });
  }
}

/** The entry `reference`, to the type keyed `key`, names: a type with an entry is referred to by it. */
function entryNamed(reference: TypeReference, key: string): TypeId {
  return reference.kind === 'named'
    ? reference.type
    : unreachable(`${key} keys a type with no entry.`);
}

function notKept(key: string): never {
  return unreachable(`A kept entry asks for ${key}, which isn't kept.`);
}

/** The entry at `index`; a constant's value may be `null`, so presence is read off the length. */
function entryAt<T>(entries: readonly T[], index: number): T {
  return index < entries.length
    ? (entries[index] as T)
    : unreachable(`Nothing is numbered ${String(index)}.`);
}

/**
 * Whether the key `spell` spells with an entry's keys names only the std's declarations and types
 * (`namesOnlyStd`), and nodes only in its modules.
 */
function spellsOnlyStd(checker: LoweringChecker, spell: (keys: EntryKeys) => string): boolean {
  const keys = entryKeysOf(checker);
  let onlyStd = true;
  const inStd = (within: BodyOwner) => {
    onlyStd &&= checker.isStd(ownerModule(checker, within));
  };
  spell({
    declaration: (declaration) => {
      onlyStd &&= checker.isStd(checker.moduleOf(declaration));
      return keys.declaration(declaration);
    },
    type: (type) => {
      onlyStd &&= namesOnlyStd(checker, type);
      return keys.type(type);
    },
    nested: (nested, within) => {
      inStd(within);
      return keys.nested(nested, within);
    },
    annotation: (annotation, within) => {
      inStd(within);
      return keys.annotation(annotation, within);
    },
    fieldLoop: (header, within) => {
      inStd(within);
      return keys.fieldLoop(header, within);
    },
  });
  return onlyStd;
}
