/**
 * The types each `any` type holds among the conversions a closure made (held-closure.ts), and the
 * conversions a read out of an `any` finds among them (held-members.ts): a type follows every
 * chain of moves, and is found where a move names a trait it wasn't put in for.
 *
 * Kept as the closure grows: a conversion is taken once, and a value moves on alone through the
 * moves reading where it lands. Asked whole of every conversion made at each step, a chain of n
 * witnesses each putting in the next costs n rounds over n² conversions.
 */

import { addToGroup } from '../../../../../../foundation/structures/collections/groups.ts';
import { memo } from '../../../../../../foundation/structures/memo/index.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { witnessesPutIn } from '../../../../types/fitting/any-conversions.ts';
import type { AnyType, Type } from '../../../../types/type/index.ts';
import type { Found, MadeConversion } from './held-closure.ts';

/** A type an `any` holds, and the values of it put into an `any` as written that reached it. */
interface Held {
  readonly member: Type;
  readonly puts: Set<MadeConversion>;
}

export class HeldTypes {
  readonly #checker: CheckerContext;
  /** What each `any` type holds, by its key, each type by its own. */
  readonly #held = new Map<string, Map<string, Held>>();
  /** The moves reading each `any` type, by its key. */
  readonly #moves = new Map<string, MadeConversion[]>();
  readonly #found = new Map<string, Found>();

  constructor(checker: CheckerContext) {
    this.#checker = checker;
  }

  /** The conversions found so far, each as the read making it stands, in its code. */
  found(): readonly Found[] {
    return [...this.#found.values()];
  }

  /** Takes `made`, conversions not taken before, and moves on what they let the moves reach. */
  add(made: readonly MadeConversion[]): void {
    const { typeKeys } = this.#checker;
    for (const each of made) {
      const { to, member } = each.conversion;
      if (member.kind === 'any') {
        const from = typeKeys.typeKey(member);
        addToGroup(this.#moves, from, each);
        // Snapshot: the move may read the `any` it moves into.
        for (const held of [...this.#holding(member).values()]) {
          for (const put of [...held.puts]) {
            this.#moveOn(each, held.member, put);
          }
        }
      } else if (witnessesPutIn(this.#checker, each.conversion) !== undefined) {
        // A value of a type known here, whose witnesses are named.
        this.#put(to, member, each);
      }
    }
  }

  #holding(any: AnyType): Map<string, Held> {
    return memo(this.#held, this.#checker.typeKeys.typeKey(any), () => new Map<string, Held>());
  }

  /** The values of `member` that `any` holds: none yet, where it held none of the type. */
  #heldIn(any: AnyType, member: Type): Held {
    const made = (): Held => ({ member, puts: new Set<MadeConversion>() });
    return memo(this.#holding(any), this.#checker.typeKeys.typeKey(member), made);
  }

  /**
   * Holds `put`, a value of `member`, in `to`, and moves it on through every move reading `to`,
   * and those reading where it lands: one value at a time, so a value added costs what it
   * reaches, never what is held already.
   */
  #put(to: AnyType, member: Type, put: MadeConversion): void {
    const { typeKeys } = this.#checker;
    const pending = [to];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const held = this.#heldIn(next, member);
      if (!held.puts.has(put)) {
        held.puts.add(put);
        const moves = this.#moves.get(typeKeys.typeKey(next)) ?? [];
        pending.push(...moves.flatMap((move) => this.#target(move, member)));
      }
    }
  }

  /** Moves `put`, a value of `member` that the `any` `move` reads out of holds, where it reads it into. */
  #moveOn(move: MadeConversion, member: Type, put: MadeConversion): void {
    for (const target of this.#target(move, member)) {
      this.#put(target, member, put);
    }
  }

  /**
   * The `any` type `move` takes a value of `member` into, where that may hold it: found, where it
   * names a trait the `any` read out of didn't, as the first such read stands, with every value
   * of the type that reaches it.
   */
  #target(move: MadeConversion, member: Type): readonly AnyType[] {
    const { typeKeys, traitObjects } = this.#checker;
    const { to, member: from } = move.conversion;
    const memberKey = typeKeys.typeKey(member);
    const isHeld = this.#holding(to).has(memberKey);
    if (from.kind !== 'any' || !(isHeld || traitObjects.canHold(member, to))) {
      return [];
    }
    const held = this.#heldIn(to, member);
    const key = `${memberKey} ${typeKeys.typeKey(to)}`;
    // An `any` of traits among the first's carries nothing the value didn't carry in.
    if (!(this.#found.has(key) || traitObjects.holds(from, to))) {
      this.#found.set(key, { ...move, conversion: { to, member }, key, puts: held.puts });
    }
    return [to];
  }
}
