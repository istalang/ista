/**
 * Host modules (§17.3): the JavaScript modules a program's manifest lists to implement its externs,
 * loaded and joined here for whatever runs the program: `ista run` (cli/hosts/program-hosts.ts), a
 * standalone build run by itself (live/standalone.ts), a playground's runner. A module's default
 * export implements externs by key, against JSON, as every host does (host-natives.ts
 * `HostExterns`), so it is taken as it is: each function takes the extern's arguments, in order,
 * as JSON values, and gives its result. One for an extern returning a future, which is live
 * (proposal 8, Rule 9), may give a promise, which resolves the future as it settles; one that
 * rejects panics the run waiting on it.
 *
 * - **Addresses in, data out** (`hostsTogether`): a runner says where each module is imported
 *   from and which package copy it is of; it gets the externs, each module's `playground` export
 *   as the module gave it, and what is wrong, and words each problem where its user reads it.
 *   Finding a module's file is the project's (project/packages/host-files.ts), so nothing here
 *   reaches a disk.
 * - Whatever a module's import throws is the module's own failing (a syntax error, a throw at its
 *   top level, an import of its own that is missing), so it is unfit, never a toolchain bug.
 * - A module of a linked package keys its externs as that package sees them, respelled here as
 *   the program holds them (mounted-externs.ts); one of the root as every key is spelled.
 * - Two modules implementing one extern are a mistake of the manifest, known only once both are
 *   loaded. The first listed implements it, and the later one is a problem.
 * - No Node built-in is reached here, as a module is imported by its URL.
 */

import { repeatedExternWords } from '../../../foundation/language/failures/host-problems.ts';
import { rootCopy } from '../../../foundation/language/names/package-paths.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import { unlessRefused } from '../../refusal.ts';
import type { HostExterns } from './host-natives.ts';
import { type ModuleImport, platformImport } from './module-import.ts';
import { type MountedPackages, mountedExterns } from './mounted-externs.ts';

/**
 * A host module loaded: its externs, and its `playground` export as it gave it, undefined without
 * one, for whoever reads such a part to check; or why it can't implement externs, the user's to fix.
 */
export type LoadedHostModule =
  | { readonly kind: 'loaded'; readonly externs: HostExterns; readonly playground: unknown }
  | { readonly kind: 'unfit'; readonly problem: string };

/**
 * Loads the host module at `url`, which messages name `path`, through `imported`; its default
 * export must be an object of functions.
 */
export async function importedHostModule(
  url: string,
  path: string,
  imported: ModuleImport = platformImport,
): Promise<LoadedHostModule> {
  let loaded: unknown;
  try {
    loaded = await imported(url);
  } catch (error) {
    return { kind: 'unfit', problem: `${path} failed to load: ${String(error)}` };
  }
  const { default: given, playground } = loaded as {
    readonly default?: unknown;
    readonly playground?: unknown;
  };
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
  return { kind: 'loaded', externs: given as HostExterns, playground };
}

/** A host module to load. */
export interface HostAddress {
  /** How the program's list names it, which a problem of the list names it by. */
  readonly host: string;
  /** Where it is imported from. */
  readonly url: string;
  /** How a message about the module itself names it, such as its file's path. */
  readonly path: string;
  /** The package copy it is of, whose names its externs' keys use (`rootCopy` for the root's). */
  readonly copy: string;
}

/** A host module of the package copy `copy` at `url`, named `host` in its list and in messages. */
export function packageHost(host: string, url: string, copy: string): HostAddress {
  return { host, url, path: host, copy };
}

/** A host module of the program's own package at `url`, named `host` in its list and in messages. */
export function rootHost(host: string, url: string): HostAddress {
  return packageHost(host, url, rootCopy);
}

/** An extern two of a program's hosts implement: the later one, its place in the list, and the earlier. */
export interface RepeatedExtern {
  readonly index: number;
  readonly host: string;
  readonly other: string;
  readonly key: string;
}

/** What is wrong with a program's hosts: a module that implements no externs, or an extern two do. */
export type HostProblem =
  | { readonly kind: 'unfit'; readonly host: string; readonly problem: string }
  | ({ readonly kind: 'repeated' } & RepeatedExtern);

/** `problem` in words, for a runner that only says it; one reporting it at its place words it too. */
export function hostProblemWords(problem: HostProblem): string {
  return problem.kind === 'unfit'
    ? problem.problem
    : repeatedExternWords(problem.host, problem.key, problem.other);
}

/** A program's host modules together. */
export interface HostsTogether {
  /** The externs of every module that loaded, each by its first implementer. */
  readonly externs: HostExterns;
  /** Which listed host implements each of `externs`, by the extern's key. */
  readonly implementers: Readonly<Record<string, string>>;
  /** The `playground` export of each module that has one, as the module gave it. */
  readonly playgrounds: readonly { readonly host: string; readonly playground: unknown }[];
  /** The unfit modules, in the list's order, then the externs two implement. */
  readonly problems: readonly HostProblem[];
}

/**
 * The modules at `hosts` loaded and joined, their externs keyed as a program holding `packages`
 * spells them. Each is imported through `imported`: a page's bundle holds its host modules itself,
 * where no address of theirs can be imported.
 */
export async function hostsTogether(
  hosts: readonly HostAddress[],
  packages: MountedPackages,
  imported?: ModuleImport,
): Promise<HostsTogether> {
  const loads = await Promise.all(hosts.map((host) => keyedHostModule(host, packages, imported)));
  const each = hosts.map(({ host }, index) => ({
    host,
    index,
    loaded: loads[index] ?? unreachable('Every host listed was loaded.'),
  }));
  const fit = each.flatMap(({ loaded, ...listed }) =>
    loaded.kind === 'loaded' ? [{ ...listed, ...loaded }] : [],
  );
  const implementing = new Map<string, { host: string; extern: HostExterns[string] }>();
  const repeated: HostProblem[] = [];
  for (const { host, index, externs } of fit) {
    for (const [key, extern] of Object.entries(externs)) {
      const other = implementing.get(key);
      if (other === undefined) {
        implementing.set(key, { host, extern });
      } else {
        repeated.push({ kind: 'repeated', index, host, other: other.host, key });
      }
    }
  }
  return {
    externs: Object.fromEntries([...implementing].map(([key, { extern }]) => [key, extern])),
    implementers: Object.fromEntries([...implementing].map(([key, { host }]) => [key, host])),
    playgrounds: fit.flatMap(({ host, playground }) =>
      playground === undefined ? [] : [{ host, playground }],
    ),
    problems: [
      ...each.flatMap(({ host, loaded }): HostProblem[] =>
        loaded.kind === 'unfit' ? [{ kind: 'unfit', host, problem: loaded.problem }] : [],
      ),
      ...repeated,
    ],
  };
}

/** The module at `address` loaded, its externs keyed as a program holding `packages` spells them. */
async function keyedHostModule(
  { url, path, copy }: HostAddress,
  packages: MountedPackages,
  imported: ModuleImport | undefined,
): Promise<LoadedHostModule> {
  const loaded = await importedHostModule(url, path, imported);
  if (loaded.kind === 'unfit' || copy === rootCopy) {
    return loaded;
  }
  return unlessRefused(
    (): LoadedHostModule => ({
      ...loaded,
      externs: mountedExterns(loaded.externs, copy, packages),
    }),
    (message): LoadedHostModule => ({ kind: 'unfit', problem: `${path}: ${message}` }),
  );
}
