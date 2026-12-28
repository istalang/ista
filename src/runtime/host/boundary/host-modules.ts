/**
 * Host modules (§17.3): the JavaScript modules a program's manifest lists to implement its externs,
 * as whatever runs its `main` loads them: `ista run` (cli/hosts/program-hosts.ts) and a standalone
 * build run by itself (live/standalone.ts). A module's default export implements externs by key,
 * against JSON, as every host does (host-natives.ts `HostExterns`), so it is taken as it is: each
 * function takes the extern's arguments, in order, as JSON values, and gives its result. One for
 * an extern returning a future, which is live (proposal 8, Rule 9), may give a promise, which
 * resolves the future as it settles; one that rejects panics the run waiting on it.
 *
 * - Whatever a module's import throws is the module's own failing (a syntax error, a throw at its
 *   top level, an import of its own that is missing), so it is unfit, never a toolchain bug.
 * - Two modules implementing one extern are a mistake of the manifest, known only once both are
 *   loaded; each runner words it where its user reads it.
 * - No Node built-in is reached here, as a module is imported by its URL.
 */

import type { HostExterns } from './host-natives.ts';

/** A host module loaded, its externs, or why it can't implement them: the user's to fix. */
export type LoadedHostModule =
  | { readonly kind: 'loaded'; readonly externs: HostExterns }
  | { readonly kind: 'unfit'; readonly problem: string };

/**
 * Loads the host module at `url`, which messages name `path`; its default export must be an object
 * of functions.
 */
export async function importedHostModule(url: string, path: string): Promise<LoadedHostModule> {
  let loaded: unknown;
  try {
    loaded = await import(url);
  } catch (error) {
    return { kind: 'unfit', problem: `${path} failed to load: ${String(error)}` };
  }
  const given = (loaded as { readonly default?: unknown }).default;
  if (given === null || typeof given !== 'object') {
    return { kind: 'unfit', problem: `${path} has no default export of extern implementations.` };
  }
  const notFunction = Object.entries(given).find(([, each]) => typeof each !== 'function');
  if (notFunction !== undefined) {
    return {
      kind: 'unfit',
      problem: `${path} exports '${notFunction[0]}', which isn't a function.`,
    };
  }
  return { kind: 'loaded', externs: given as HostExterns };
}

/** An extern two of a program's hosts implement: the later one, its place in the list, and the earlier. */
export interface RepeatedExtern {
  readonly index: number;
  readonly host: string;
  readonly other: string;
  readonly key: string;
}

/** The externs of `hosts` together, each named as its list names it; or the first that two implement. */
export function externsTogether(
  hosts: readonly { readonly host: string; readonly externs: HostExterns }[],
): { readonly externs: HostExterns } | { readonly repeated: RepeatedExtern } {
  const implementing = new Map<string, { host: string; extern: HostExterns[string] }>();
  for (const [index, { host, externs }] of hosts.entries()) {
    for (const [key, extern] of Object.entries(externs)) {
      const other = implementing.get(key);
      if (other !== undefined) {
        return { repeated: { index, host, other: other.host, key } };
      }
      implementing.set(key, { host, extern });
    }
  }
  return {
    externs: Object.fromEntries([...implementing].map(([key, { extern }]) => [key, extern])),
  };
}
