/**
 * How many changes of the editor's documents the language server holds, and a wait for as many as
 * the page had made: a build is asked for on the session's channel, and the edits it is to hold
 * travel on the server's, which nothing orders against it, so a build waits until the server
 * took every change made before it was asked (docs/arch/playground.md, Protocols).
 *
 * One count over every document, since the server hears them in the order they were made: a file
 * made, renamed or deleted is a change as an edit is.
 */

/** The changes the server took, counted, and the waits for them. */
export interface ChangesSynced {
  /** The server took one more (`DocumentsHeard.synced`). */
  readonly synced: () => void;
  /** Settles once the server took `count` of them. */
  readonly reached: (count: number) => Promise<void>;
}

export function changesSynced(): ChangesSynced {
  let taken = 0;
  let waits: { count: number; reached: () => void }[] = [];
  return {
    synced: () => {
      taken += 1;
      const due = waits.filter(({ count }) => count <= taken);
      waits = waits.filter((wait) => !due.includes(wait));
      for (const { reached } of due) {
        reached();
      }
    },
    reached: (count) =>
      count <= taken
        ? Promise.resolve()
        : new Promise((reached) => {
            waits.push({ count, reached });
          }),
  };
}
