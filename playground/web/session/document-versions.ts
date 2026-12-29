/**
 * The version of each document a language server holds, and a wait for one: a build is asked for
 * on the session's channel and the edits it is to hold travel on the server's, and nothing orders
 * the two, so a build waits until the server wrote the version it was asked of
 * (docs/work/playground/contracts.md §3).
 */

/** The versions written, and the waits for them. */
export interface DocumentVersions {
  /** The server wrote `version` of the document at `uri` (`DocumentsHeard.written`). */
  readonly written: (uri: string, version: number) => void;
  /** Settles once the document at `uri` stands at `version` or later, with the version it stands at. */
  readonly reached: (uri: string, version: number) => Promise<number>;
}

export function documentVersions(): DocumentVersions {
  const held = new Map<string, number>();
  let waits: { uri: string; version: number; reached: (stands: number) => void }[] = [];
  return {
    written: (uri, version) => {
      held.set(uri, version);
      const due = waits.filter((wait) => wait.uri === uri && wait.version <= version);
      waits = waits.filter((wait) => !due.includes(wait));
      for (const { reached } of due) {
        reached(version);
      }
    },
    reached: (uri, version) => {
      const stands = held.get(uri);
      return stands !== undefined && stands >= version
        ? Promise.resolve(stands)
        : new Promise((reached) => {
            waits.push({ uri, version, reached });
          });
    },
  };
}
