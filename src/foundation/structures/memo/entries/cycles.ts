/**
 * The cycles a revision's entries find as they compute (index.ts): Tarjan's stack, the cuts open
 * on it, and the path of each cycle as it was found.
 *
 * - **A cut** stands for a cycle no table on it answers: an entry reached again while it computes,
 *   its table with no stand-in, is a broken invariant, but for one reached under a cut opened by an
 *   entry started after it, which then is a member of that cycle as if it had read the entry.
 * - **A cycle's path** is the entries computing from the one reached again up to the one reaching
 *   it, each asking for the next: kept on each of them when first found, so a member says through
 *   what it reaches itself, whichever of them was entered first.
 */

import { type Entry, standInOf, type Table, type TableOptions } from './entry.ts';
import { ReachedRunning } from './reached-running.ts';

/** An entry on a cycle's path: its table, and the key and context it was asked by. */
export interface CycleLink {
  readonly table: string;
  readonly key: unknown;
  readonly context: unknown;
}

export class Cycles<Note> {
  /** Tarjan's stack: the running entries and the computed ones whose component is still open. */
  readonly open: Entry<Note>[] = [];
  /** The entries whose cuts are open now (`cutting`), innermost last. */
  readonly #cuts: Entry<Note>[] = [];
  /** The path of the first cycle found through each entry, the entry reached again first. */
  readonly #paths = new WeakMap<Entry<Note>, readonly Entry<Note>[]>();

  /** Closes the component made of the open entries from `depth` up. */
  close(depth: number): void {
    for (const each of this.open.splice(depth)) {
      each.open = false;
    }
  }

  /**
   * What `entry`, of a table made with `options`, answers while it computes or once found on a
   * cycle (entry.ts `standInOf`); one running with no stand-in under a cut opened after it started
   * throws what that cut catches.
   */
  answering(entry: Entry<Note>, options: TableOptions<unknown, unknown, unknown>): unknown {
    const cut = this.#cuts.some((each) => entry.order < each.order);
    if (entry.running && options.cyclic === undefined && cut) {
      throw new ReachedRunning(entry);
    }
    return standInOf(entry, options);
  }

  /**
   * What `work` gives; or what `cut` gives, where `work` reached an entry computing beneath
   * `current`, the entry computing now, whose table has no stand-in (the banner). What `work` had
   * started is dropped, as when anything is thrown through an entry.
   */
  cutting<Result>(current: Entry<Note>, work: () => Result, cut: () => Result): Result {
    this.#cuts.push(current);
    try {
      return work();
    } catch (error) {
      if (!(error instanceof ReachedRunning) || error.entry.order >= current.order) {
        throw error;
      }
      current.lowest = Math.min(current.lowest, error.entry.order);
      return cut();
    } finally {
      this.#cuts.pop();
    }
  }

  /**
   * Whether the cycle `entry` lies on so far holds an entry of another table, among `tables`, that
   * owns its cycles (`Cyclic.owns`): the open entries from the lowest one `entry` reached up, and from the lowest each
   * of those reached, are one component once it closes.
   */
  ownedByAnother(entry: Entry<Note>, tables: ReadonlyMap<string, Table<Note>>): boolean {
    let { lowest } = entry;
    for (let at = this.open.length - 1; at >= 0; at -= 1) {
      const each = this.open[at];
      if (each === undefined || each.order < lowest) {
        return false;
      }
      if (each.table !== entry.table && tables.get(each.table)?.options.cyclic?.owns === true) {
        return true;
      }
      lowest = Math.min(lowest, each.lowest);
    }
    return false;
  }

  /** Records that `target`, among `running`, innermost last, was reached again: a cycle's path. */
  reached(running: readonly Entry<Note>[], target: Entry<Note>): void {
    const path = running.slice(running.indexOf(target));
    for (const each of path) {
      if (!this.#paths.has(each)) {
        this.#paths.set(each, path);
      }
    }
  }

  /**
   * The entries between `entry` and itself on the first cycle found through it, in the order each
   * asks for the next; none for an entry no cycle was found through.
   */
  pathOf(entry: Entry<Note> | undefined): readonly CycleLink[] {
    const path = (entry && this.#paths.get(entry)) ?? [];
    const at = path.indexOf(entry as Entry<Note>);
    return [...path.slice(at + 1), ...path.slice(0, at)];
  }
}
