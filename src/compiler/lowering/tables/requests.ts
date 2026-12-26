/**
 * What each entry asks of the tables: the set of functions, types, constants and modules an entry's
 * lowering or a type entry's layout asks for, whether they were there already or not. A program
 * reusing an entry another lowered (kept/std-lowering.ts) asks for the same set again, so its tables
 * hold exactly what lowering the entry itself would have put there; in what order is no matter,
 * since a Definition never shows which entry lowering reached first.
 *
 * - A request goes to the entry being lowered or laid out; one made outside every entry, as `lower`
 *   lists the starts, belongs to none.
 * - What an entry asks of the clean check (checked-reading.ts) is its own too, in the order asked:
 *   the check answers for the constant computing, noting what its call runs, so a program taking
 *   the entry over asks it all again.
 * - An entry doing to the tables what no request says, listing a start, is marked
 *   (`unrepeatable`): no program may take it over.
 */

import type { ReferenceKind } from '../../../definition/references.ts';
import { withPushed } from '../../../foundation/structures/collections/stack.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import type { ModuleId } from '../../program/module-ids.ts';
import type { SyntaxNode } from '../../syntax/tree/index.ts';

/**
 * A kind of table a request asks of, as references are renumbered by: no dictionary, which folding
 * makes once lowering is done (folding/).
 */
export type RequestKind = Exclude<ReferenceKind, 'dictionary'>;

/** A request for an entry of a table, by its index there. */
export interface TableRequest {
  readonly kind: RequestKind;
  readonly index: number;
}

/** What a set of requests belongs to: a function entry's lowering, or a type entry's layout. */
export interface RequestOwner {
  readonly kind: 'function' | 'type';
  readonly index: number;
}

/**
 * A question lowering put to the clean check (`CheckedClean`): whether `node`, of `module`, may be
 * `named` by its key, or its body `read`.
 */
export interface CleanQuestion {
  readonly asked: 'named' | 'read';
  readonly module: ModuleId;
  readonly node: SyntaxNode;
}

/** What one owner asked: its requests, each by its code, and its questions, in order. */
interface Asked {
  readonly requests: Set<number>;
  readonly questions: CleanQuestion[];
  unrepeatable: boolean;
}

/** Each request kind, by its place in a request's code, which tells requests apart in one number. */
const kinds: readonly RequestKind[] = ['function', 'type', 'constant', 'module'];

function codeOf({ kind, index }: TableRequest): number {
  return index * kinds.length + kinds.indexOf(kind);
}

function requestOf(code: number): TableRequest {
  const kind = kinds[code % kinds.length] ?? unreachable(`${String(code)} codes no request.`);
  return { kind, index: Math.floor(code / kinds.length) };
}

export class TableRequests {
  readonly #asked = { function: new Map<number, Asked>(), type: new Map<number, Asked>() };
  /** What the entries being lowered or laid out asked, the innermost last. */
  readonly #working: Asked[] = [];

  /** Records a request for entry `index` of the `kind` table, made by the entry `during` runs. */
  record(kind: RequestKind, index: number): void {
    this.#working.at(-1)?.requests.add(codeOf({ kind, index }));
  }

  /** Records `question`, put to the clean check by the entry `during` runs. */
  ask(question: CleanQuestion): void {
    this.#working.at(-1)?.questions.push(question);
  }

  /** Marks the entry `during` runs as doing what no request says (the banner). */
  unrepeatable(): void {
    const working = this.#working.at(-1);
    if (working !== undefined) {
      working.unrepeatable = true;
    }
  }

  /** What `run` gives, what it asks recorded as `owner`'s. */
  during<T>(owner: RequestOwner, run: () => T): T {
    const asked = memo(this.#asked[owner.kind], owner.index, () => ({
      requests: new Set<number>(),
      questions: [],
      unrepeatable: false,
    }));
    return withPushed(this.#working, asked, run);
  }

  /** The requests `owner` made. */
  of(owner: RequestOwner): readonly TableRequest[] {
    return [...(this.#asked[owner.kind].get(owner.index)?.requests ?? [])].map(requestOf);
  }

  /** The questions `owner` put to the clean check, in order. */
  questionsOf(owner: RequestOwner): readonly CleanQuestion[] {
    return this.#asked[owner.kind].get(owner.index)?.questions ?? [];
  }

  /** Whether asking again for what `owner` asked does to the tables all its lowering did. */
  repeats(owner: RequestOwner): boolean {
    return this.#asked[owner.kind].get(owner.index)?.unrepeatable !== true;
  }
}
