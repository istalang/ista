/**
 * The notes an entry reaches (index.ts): its own and those of every entry it read, transitively,
 * found by walking what each read, each entry once.
 */

import { pushAll } from '../../collections/stack.ts';
import { unreachable } from '../../unreachable.ts';
import type { Entry, Table } from './entry.ts';

/** The entry of `key` in `table`, which some entry or caller asked for before. */
export function askedFor<Note>(table: Table<Note>, key: unknown): Entry<Note> {
  return table.entries.get(key) ?? unreachable('Notes were read from an entry never asked for.');
}

/** The notes of `entry` and of every entry it read, transitively, each entry once. */
export function notesFrom<Note>(entry: Entry<Note>): readonly Note[] {
  return [...entry.notes, ...notesOfReads(entry)];
}

/**
 * The notes of `entry` and of every entry it read, transitively, but for those of entries `walked`
 * holds, which it adds each entry it reaches to: walks sharing one set cost what one walk does.
 */
export function unwalkedNotes<Note>(entry: Entry<Note>, walked: WalkedEntries): readonly Note[] {
  const notes: Note[] = [];
  const pending = [entry];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    if (!walked.has(next)) {
      walked.add(next);
      pushAll(notes, next.notes);
      pushAll(pending, next.reads);
    }
  }
  return notes;
}

/** The entries walks sharing it have reached (`unwalkedNotes`). */
export type WalkedEntries = Set<object>;

/** How many walks of notes have started, each one's number stamped on the entries it reaches. */
let walks = 0;

/**
 * The notes of every entry `entry` read, transitively, each entry once, its own left out. An entry
 * reached is stamped with the walk's number rather than kept in a set: a walk reaches thousands of
 * entries, and a walk runs to its end before another starts.
 */
function notesOfReads<Note>(entry: Entry<Note>): readonly Note[] {
  walks += 1;
  const walk = walks;
  entry.walk = walk;
  const pending = [...entry.reads];
  const notes: Note[] = [];
  for (const read of pending) {
    read.walk = walk;
  }
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    pushAll(notes, next.notes);
    for (const read of next.reads) {
      if (read.walk !== walk) {
        read.walk = walk;
        pending.push(read);
      }
    }
  }
  return notes;
}

/** The notes of every entry `running`, computing now, has read so far, logged as its read. */
export function loggedNotes<Note>(running: Entry<Note>): readonly Note[] {
  const notes = notesOfReads(running);
  running.log.push({ kind: 'notes', notes });
  return notes;
}

/** What `work` gives, the `notes` made meanwhile kept only where `keeps` says so once it is done. */
export function keptIf<Note, Result>(
  notes: Note[],
  work: () => Result,
  keeps: () => boolean,
): Result {
  const before = notes.length;
  const result = work();
  if (!keeps()) {
    notes.length = before;
  }
  return result;
}
