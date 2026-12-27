/**
 * The function table of a Definition (docs/arch/definition.md): each entry numbered by its key the
 * first time it is asked for and lowered afterwards from a worklist, so a call can name one that
 * isn't lowered yet, including itself.
 *
 * - A **pending** entry is lowered once, the first asked for first unless the tables were given an
 *   order of their own (`PendingOrder`).
 * - A **closing** entry switches over every variant of an `any` type's enum so far (entries.ts): it
 *   is first written once the worklist is empty.
 * - An entry that read an `any` type's variants, a closing one or one naming a variant's index
 *   (type-table/), is written again whenever the type has gained a variant since, which may have
 *   moved the indexes it named, until no entry is stale: every index is the finished enum's.
 * - Entries lowered from one source function share the number of the one of least key as their
 *   `body`, which `==` reads their closures by (§6.4): chosen once every entry is numbered, so it
 *   never depends on which lowering reached first.
 * - An entry another program lowered (kept/std-lowering.ts) is numbered and queued as one asked for
 *   anew is, and taken over in place of being lowered.
 * - An entry another program kept for other variants than its `any` types have yet (`unsettled`)
 *   is **put off** until nothing else is left to write, when they have most of what they will:
 *   written in its turn it would be lowered for variants still to grow, and lowered again after.
 * - What each entry's lowering asks of the tables is recorded as its own (requests.ts).
 */

import { keyNumberOf } from '../../../definition/keys/key-numbers.ts';
import type { FunctionId, TypeId } from '../../../definition/table-ids.ts';
import { compareOrdered } from '../../../foundation/language/values/order.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import type { LoweringChecker } from '../declared-types.ts';
import { type EntryIdentities, identityOf, type LoweredEntry } from './entries.ts';
import type { UnfoldedFunction } from './folding/unfolded.ts';
import type { EntryKeys } from './instances/entry-keys.ts';
import { codeOfEntry } from './instances/index.ts';
import type { NameParts } from './instances/instance-keys.ts';
import type { LoweringReads } from './kept/lowering-reads.ts';
import { readModulesSpelled } from './kept/named-modules.ts';
import type { TableRequests } from './requests.ts';
import type { TypeTable, VariantRead } from './type-table/index.ts';

/** An entry with the index it was numbered. */
interface Numbered {
  readonly index: FunctionId;
  readonly entry: LoweredEntry;
}

/** What `FunctionTableSeams.taken` answers of an entry kept only for other variants than these. */
export const unsettled = Symbol('unsettled');

/** An entry still to be written: one to lower, or one another program lowered to take over. */
type Pending = Numbered | { readonly index: FunctionId; readonly adopted: () => UnfoldedFunction };

/** An entry of a family (`EntryIdentity.body`): its source function's key, and its name in parts. */
export interface FamilyMember {
  readonly body: string;
  readonly nameParts: NameParts;
}

/** An entry this program lowered from its kind, not one it took over. */
export interface LoweredHere extends Numbered {
  readonly definition: UnfoldedFunction;
  /** Its family; none for a body of its own. */
  readonly family: FamilyMember | undefined;
  /** What its lowering read of `any` types' variants, which are each program's own. */
  readonly variantReads: readonly VariantRead[];
}

/** What an entry read of `any` types' variants as it was last written. */
interface VariantsRead {
  /** How many variants each `any` type had when the entry first read them, by its entry. */
  readonly counts: Map<TypeId, number>;
  readonly reads: VariantRead[];
}

/** Which of `count` pending entries, the first asked for first, is lowered next. */
export type PendingOrder = (count: number) => number;

/** The first pending entry: lowering's own order. */
export const firstPending: PendingOrder = () => 0;

/** What an entry lowers to; none where a mistake stops it, whose tables are then never finished. */
export type LowerEntry = (entry: LoweredEntry) => UnfoldedFunction | undefined;

/** What the function table reads of the tables around it. */
interface FunctionTableSeams {
  readonly checker: LoweringChecker;
  readonly identities: EntryIdentities;
  readonly keys: EntryKeys;
  readonly types: TypeTable;
  readonly requests: TableRequests;
  readonly reads: LoweringReads;
  readonly order: PendingOrder;
  /** Called with each entry's key as it is lowered here, never for one taken over. */
  readonly observe: ((key: string) => void) | undefined;
  /**
   * The entry keyed `key` as another program kept it for the variants its `any` types have now
   * (kept/kept-reuse.ts), asked as the entry is written, and again each time it is written anew;
   * `unsettled` where one is kept, but for other variants; none where none is.
   */
  readonly taken: (key: string) => UnfoldedFunction | typeof unsettled | undefined;
}

export class FunctionTable {
  readonly #seams: FunctionTableSeams;
  readonly #definitions: (UnfoldedFunction | undefined)[] = [];
  readonly #indexes = new Map<string, FunctionId>();
  /** Each entry's key, by its index. */
  readonly #keys: string[] = [];
  readonly #pending: Pending[] = [];
  /** Closing entries not written yet, written once nothing is pending. */
  readonly #closing: Numbered[] = [];
  /** Entries put off (the banner), each written, taken over or lowered, once nothing else is left. */
  readonly #putOff: Numbered[] = [];
  /** The family of each entry of one (`EntryIdentity.body`). */
  readonly #families = new Map<FunctionId, FamilyMember>();
  /** Each entry lowered here from its kind, by index. */
  readonly #lowered = new Map<FunctionId, LoweredEntry>();
  /** The entry being written, which reads of an `any` type's variants are noted for. */
  #writing: FunctionId | undefined;
  /** What each entry read of `any` types' variants as it was last written, by entry. */
  readonly #variantReads = new Map<FunctionId, VariantsRead>();

  constructor(seams: FunctionTableSeams) {
    this.#seams = seams;
  }

  /** What tells `entry` apart from every other: its kind, then its identity within it. */
  keyOf(entry: LoweredEntry): string {
    const { identity } = identityOf(this.#seams.identities, entry);
    return `${entry.kind}:${identity(this.#seams.keys, entry)}`;
  }

  /** The index of `entry`, keyed `key`, numbered and queued the first time it is asked for. */
  index(key: string, entry: LoweredEntry): FunctionId {
    return this.#numbered(key, (index) => {
      const { closing, body } = identityOf(this.#seams.identities, entry);
      this.#numberFamily(
        index,
        body && {
          body: `${entry.kind}:${body.key(this.#seams.keys, entry)}`,
          nameParts: body.nameParts(this.#seams.checker, entry),
        },
      );
      this.#lowered.set(index, entry);
      (closing === true ? this.#closing : this.#pending).push({ index, entry });
    });
  }

  /**
   * The index of the entry keyed `key`, numbered and queued the first time it is asked for, as
   * `index` numbers one, to be written by `adopted` (kept/kept-reuse.ts) in place of being lowered.
   */
  adopt(
    key: string,
    {
      family,
      entry,
    }: { readonly family: FamilyMember | undefined; readonly entry?: LoweredEntry | undefined },
    adopted: () => UnfoldedFunction,
  ): FunctionId {
    return this.#numbered(key, (index) => {
      this.#numberFamily(index, family);
      if (entry !== undefined) {
        this.#lowered.set(index, entry);
      }
      this.#pending.push({ index, adopted });
    });
  }

  /** The index of the entry `key` names, numbered and queued by `queue` the first time. */
  #numbered(key: string, queue: (index: FunctionId) => void): FunctionId {
    const index = memo(this.#indexes, key, () => {
      const numbered = this.#definitions.push(undefined) - 1;
      this.#keys.push(key);
      queue(numbered);
      return numbered;
    });
    this.#seams.requests.record('function', index);
    return index;
  }

  /**
   * Each entry lowered here, or taken over where lowering asked for it, by its key's number, which
   * a finished Definition's `functionKeys` names it by (definition/keys/key-numbers.ts); none a kept
   * entry only refers to, which no lowering here asked for.
   */
  loweredByNumber(): ReadonlyMap<bigint, LoweredEntry> {
    return new Map(
      [...this.#indexes].flatMap(([key, index]) => {
        const entry = this.#lowered.get(index);
        return entry === undefined ? [] : [[keyNumberOf(key), entry] as const];
      }),
    );
  }

  /** The index of the entry keyed `key`; undefined while nothing asked for it. */
  numbered(key: string): FunctionId | undefined {
    return this.#indexes.get(key);
  }

  /** Notes that entry `index` is of `family`, where it is of one. */
  #numberFamily(index: FunctionId, family: FamilyMember | undefined): void {
    if (family !== undefined) {
      this.#families.set(index, family);
    }
  }

  /**
   * Lowers, by `lowerEntry`, every entry asked for so far and every entry those ask for: the
   * pending ones, then, once none is left, each closing entry not yet written for every variant its
   * `any` type has.
   */
  lowerReached(lowerEntry: LowerEntry): void {
    for (let next = this.#nextPending(); next !== undefined; next = this.#nextPending()) {
      const { pending, last } = next;
      this.#variantReads.delete(pending.index);
      this.#writing = pending.index;
      try {
        const written = this.#seams.requests.during(
          { kind: 'function', index: pending.index },
          () =>
            'adopted' in pending ? pending.adopted() : this.#written(lowerEntry, pending, last),
        );
        if (written === unsettled) {
          // What asking read of the variants is no read of the entry's: it isn't written yet.
          this.#variantReads.delete(pending.index);
          this.#putOff.push(pending as Numbered);
        } else {
          this.#definitions[pending.index] = written;
        }
      } finally {
        this.#writing = undefined;
      }
    }
  }

  /**
   * What `pending` is written as: taken over as its `any` types stand, or what `lowerEntry` lowers it
   * to, what that reads logged as its key's (kept/lowering-reads.ts) unless the key names it only
   * within its program, where another program's reads would pass for its own.
   */
  #written(
    lowerEntry: LowerEntry,
    { index, entry }: Numbered,
    last: boolean,
  ): UnfoldedFunction | typeof unsettled | undefined {
    const key = this.#keys[index] ?? unreachable(`${String(index)} has no key.`);
    if (identityOf(this.#seams.identities, entry).programLocal === true) {
      this.#seams.observe?.(key);
      return lowerEntry(entry);
    }
    const taken = this.#seams.taken(key);
    if (taken !== undefined && (taken !== unsettled || !last)) {
      return taken;
    }
    this.#seams.observe?.(key);
    const { identity } = identityOf(this.#seams.identities, entry);
    return this.#seams.reads.during({ kind: 'function', key, of: codeOfEntry(entry) }, () => {
      readModulesSpelled(this.#seams.checker, (keys) => identity(keys, entry));
      return lowerEntry(entry);
    });
  }

  /**
   * Notes that the entry being written read the variants of the `any` type `any`, `count` so far,
   * and what it read of them.
   */
  variantsRead(any: TypeId, count: number, read: VariantRead): void {
    const writing =
      this.#writing ?? unreachable("Only an entry being written reads an any type's variants.");
    const { counts, reads } = memo(this.#variantReads, writing, () => ({
      counts: new Map<TypeId, number>(),
      reads: [],
    }));
    memo(counts, any, () => count);
    reads.push(read);
  }

  /** What entry `index` was lowered from, or taken over for; none for one a kept entry alone names. */
  entryAt(index: FunctionId): LoweredEntry | undefined {
    return this.#lowered.get(index);
  }

  /** Each entry lowered here from its kind, every pending one written. */
  *loweredHere(): Iterable<LoweredHere> {
    for (const [index, entry] of this.#lowered) {
      const family = this.#families.get(index);
      const definition = this.#definitions[index];
      if (definition === undefined) {
        unreachable(`Function ${String(index)} was referenced but never lowered.`);
      }
      const variantReads = this.#variantReads.get(index)?.reads ?? [];
      yield { index, entry, definition, family, variantReads };
    }
  }

  /** The entry written next, and whether nothing else is left to write, so it isn't put off. */
  #nextPending(): { readonly pending: Pending; readonly last: boolean } | undefined {
    const [next] = this.#pending.splice(this.#seams.order(this.#pending.length), 1);
    const first = next ?? this.#closing.shift() ?? this.#nextStale();
    if (first !== undefined) {
      return { pending: first, last: false };
    }
    const putOff = this.#putOff.shift();
    return putOff && { pending: putOff, last: true };
  }

  /** An entry that read an `any` type's variants since grown, to be written again. */
  #nextStale(): Numbered | undefined {
    const { types } = this.#seams;
    for (const [index, { counts }] of this.#variantReads) {
      if ([...counts].some(([any, count]) => types.variantCount(any) !== count)) {
        return {
          index,
          entry: this.#lowered.get(index) ?? unreachable(`${index} wasn't lowered.`),
        };
      }
    }
    return undefined;
  }

  /**
   * Every entry, each with its `body`, the keys they were numbered by, in index order, and the name
   * parts of each family's members.
   */
  finished(): {
    readonly functions: UnfoldedFunction[];
    readonly keys: readonly string[];
    readonly nameParts: ReadonlyMap<FunctionId, NameParts>;
  } {
    const keys = this.#keys;
    const bodies = this.#bodies(keys);
    const functions = this.#definitions.map((entry, index) => {
      if (entry === undefined) {
        unreachable(`Function ${index} was referenced but never lowered.`);
      }
      const body = bodies.get(index);
      return body === undefined || body === index ? entry : { ...entry, body };
    });
    const nameParts = new Map(
      [...this.#families].map(([index, { nameParts: parts }]) => [index, parts]),
    );
    return { functions, keys, nameParts };
  }

  /** Each entry running a source function, by index, with the one of least key running it. */
  #bodies(keys: readonly string[]): ReadonlyMap<FunctionId, FunctionId> {
    const keyOf = (index: FunctionId) => keys[index] ?? unreachable(`${index} has no key.`);
    const least = new Map<string, FunctionId>();
    for (const [index, { body }] of this.#families) {
      const known = least.get(body);
      if (known === undefined || compareOrdered(keyOf(index), keyOf(known)) < 0) {
        least.set(body, index);
      }
    }
    return new Map(
      [...this.#families].map(([index, { body }]) => [index, least.get(body) ?? index]),
    );
  }
}
