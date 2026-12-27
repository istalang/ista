/**
 * What one snapshot keeps of lowering its constants' calls: the entries its programs lowered that
 * another of them would lower alike (kept-entries.ts, a layer over the std's), and what lowering
 * each read (lowering-reads.ts). A snapshot's evaluator makes one (synthesized/side-programs/
 * constant-evaluator.ts), so both go with the snapshot.
 *
 * - **Reads logged as an entry of the revision** (`lowering reads`), each lowering computed inside
 *   one: a constant whose program takes a kept entry over reads that entry, so it depends on what
 *   the lowering read, declaration by declaration, as the constant whose program lowered it does.
 *   Rejected: logging the texts of the modules an entry reaches. An entry at a type of the
 *   program's own (`tableOf<User>`) reaches that type's module, so an edit anywhere in it would
 *   compute every such constant again.
 * - **Shared, so holding nothing of one constant:** every constant reading such an entry reaches
 *   all it noted and read, so a lowering asks the clean check there of the item alone, and each
 *   constant's own check after it (`sharedReads`, lowering-reads.ts). A note placing what ran in
 *   the constant that lowered first would be read by the others once that constant is edited or
 *   gone.
 * - **Keyed by the snapshot too:** a later snapshot verifies a constant by asking for the entries
 *   it read, which stand or are replayed there, but lowers nothing through them: the lowering is
 *   gone with its tables, so one that must be computed again has no answer (`GoneRead`), and the
 *   constant is computed afresh, over the later snapshot's own entries. Keyed by the entry alone,
 *   an earlier snapshot's reads standing would pass for a lowering the later one never ran.
 * - **An entry lowered while its reads are being logged** is lowered beside them, unlogged: a
 *   constant computed inside the lowering reaches the entry again, which is a cycle the checker
 *   finds where the body reads it (5027). Such an entry is never kept (`again`).
 * - **The values are not the kept entries:** a revision's entries live as long as anything reads
 *   them, a later snapshot's standing constant among it; the kept entries go with their snapshot.
 */

import type { Entries } from '../../../../foundation/structures/memo/entries/index.ts';
import { GoneRead } from '../../../../foundation/structures/memo/entries/input.ts';
import { memo } from '../../../../foundation/structures/memo/index.ts';
import { KeptEntries } from './kept-entries.ts';
import type { LoweringReads, ReadOwner } from './lowering-reads.ts';

/**
 * A lowering asked to run, which its entry lets go of as it runs: its tables go with its program;
 * and the declaration it is `of`, by which a cycle through it is named.
 */
interface AskedLowering {
  lower: (() => void) | undefined;
  readonly of: ReadOwner['of'];
}

/** How many snapshots' lowerings this process made: each one's number tells its reads apart. */
let made = 0;

export class SnapshotLowering {
  /** What lowering each entry read, in this snapshot (the banner). */
  readonly reads: LoweringReads;
  /** This snapshot's layer over each std layer, one per build. */
  readonly #layers = new Map<KeptEntries, KeptEntries>();

  constructor(entries: Pick<Entries<unknown>, 'table'>) {
    const snapshot = made;
    made += 1;
    const logged = entries.table({
      name: 'lowering reads',
      compute: (_owner: string, asked: AskedLowering): true => {
        const { lower } = asked;
        if (lower === undefined) {
          throw new GoneRead();
        }
        asked.lower = undefined;
        lower();
        return true;
      },
    });
    const keyOf = ({ kind, key }: ReadOwner) => `${String(snapshot)}:${kind}:${key}`;
    this.reads = {
      during: (owner, lower) => {
        const key = keyOf(owner);
        if (logged.running(key)) {
          return lower();
        }
        let lowered: { readonly value: ReturnType<typeof lower> } | undefined;
        logged.get(key, {
          lower: () => {
            lowered = { value: lower() };
          },
          of: owner.of,
        });
        // Logged already, by another program of the snapshot: read again above, and lowered here.
        return lowered === undefined ? lower() : lowered.value;
      },
      again: (owner) => {
        const key = keyOf(owner);
        return !logged.running(key) && logged.computed(key) === true;
      },
    };
  }

  /** This snapshot's layer over `std`, the std's layer for one build. */
  over(std: KeptEntries): KeptEntries {
    return memo(this.#layers, std, () => new KeptEntries(std));
  }
}
