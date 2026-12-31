/**
 * The one rule of "still as it was read" on disk (../project-files.ts `readings`): a path's stamp,
 * and its settled tick. What the disk half keeps by key (disk-files.ts `DiskReadings`) and what an
 * app keeps of the files through a reading both hold by it.
 */

import { type Stats, statSync } from 'node:fs';
import { orNothing } from '../errno.ts';

/** What is at `path` on disk, through links; `undefined` for nothing there (`orNothing`). */
export function statOnDisk(path: string): Stats | undefined {
  return orNothing(() => statSync(path, { throwIfNoEntry: false }));
}

/**
 * How old a path's mtime must be for what was read from it to be kept: the coarsest file system
 * timestamp (FAT's two seconds). A change in the same tick as one made just before the reading would
 * keep the mtime the reading saw, and go unseen.
 */
const settledMilliseconds = 2000;

/**
 * What tells a path's change in its stat: its inode, size, mtime and ctime, so a write setting its
 * mtime back still shows; none for nothing there.
 */
function stampOf(stat: Stats | undefined): string {
  return stat === undefined ? 'none' : `${stat.ino} ${stat.size} ${stat.mtimeMs} ${stat.ctimeMs}`;
}

/**
 * Paths as the disk held them when each was noted: the one rule of "still as it was read" on
 * disk. They are current while every path keeps the stamp it had, and only if each was settled
 * when noted: one whose mtime is too near the moment these began may change again within its
 * tick, unseen, so what was read of it is never kept. A path with nothing there is settled: a
 * file made at it shows whatever its tick, which is how a file looked for and not found is found
 * once added.
 */
export class DiskStamps {
  readonly #stamps = new Map<string, string>();
  /** When these began: nothing noted was read before it. */
  readonly #since = Date.now();
  /** The paths too new, when noted, to tell their next change. */
  readonly #unsettled = new Set<string>();

  /** Notes `path` as it stands, unless it is noted already. */
  note(path: string): void {
    if (!this.#stamps.has(path)) {
      const stat = statOnDisk(path);
      this.#stamps.set(path, stampOf(stat));
      if (stat !== undefined && stat.mtimeMs >= this.#since - settledMilliseconds) {
        this.#unsettled.add(path);
      }
    }
  }

  /** Notes every path of `others` as they noted it, settled or not as theirs were. */
  noteAll(others: DiskStamps): void {
    for (const [path, stamp] of others.#stamps) {
      if (!this.#stamps.has(path)) {
        this.#stamps.set(path, stamp);
      }
    }
    for (const path of others.#unsettled) {
      this.#unsettled.add(path);
    }
  }

  /** Every path noted. */
  get paths(): readonly string[] {
    return [...this.#stamps.keys()];
  }

  get isSettled(): boolean {
    return this.#unsettled.size === 0;
  }

  isCurrent(): boolean {
    return (
      this.isSettled &&
      [...this.#stamps].every(([path, stamp]) => stampOf(statOnDisk(path)) === stamp)
    );
  }
}
