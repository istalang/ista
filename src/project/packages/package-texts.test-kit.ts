/**
 * A package's manifest and lockfile as their texts, for a test that writes a project: pure text,
 * reading no disk and making no folder, so a kit that only lays texts in memory takes these alone
 * (packages.test-kit.ts writes them to a temporary project).
 */

import type { CopyPath } from '../../foundation/language/names/package-paths.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { Lock, Locked } from '../../packages/lock.ts';
import { packageNameOf, versionOf } from '../../packages/manifest.ts';
import { lockText } from '../../packages/schema/codec/lock.ts';

/** A package's manifest: its `name` and `version`, then `fields` as lines written whole. */
export function manifestWith(name: string, version: string, ...fields: string[]): string {
  return [
    "from '/std/package' import Package, Program, Source",
    'const package = Package:',
    `  name: "${name}"`,
    `  version: "${version}"`,
    '  ista: "*"',
    '  license: "MIT"',
    ...fields,
    '',
  ].join('\n');
}

/** A package's manifest: its `name` and `version`, and its links as written lines. */
export function manifest(name: string, version: string, ...links: string[]): string {
  const field = links.length === 0 ? [] : ['  links:', ...links.map((link) => `    ${link}`)];
  return manifestWith(name, version, ...field);
}

export const gitLink = (mount: string, url: string, ref = 'v1') =>
  `"${mount}": Source.Git(url: "${url}", ref: "${ref}")`;

/** The lock entry of a root's own `Path` package `name` at `version`, in its folder `dir`. */
export function pathLockedOf(name: string, version: string, dir: string): Locked {
  return {
    name: packageNameOf(name) ?? unreachable(`${name} is no package name`),
    version: versionOf(version) ?? unreachable(`${version} is no version`),
    source: { kind: 'path', dir },
  };
}

/** The lockfile's text pinning `entries`, each by the copy path written as its key. */
export function lockTextOf(entries: readonly (readonly [string, Locked])[]): string {
  const lock: Lock = new Map(entries.map(([copy, locked]) => [copy as CopyPath, locked]));
  return lockText(lock);
}

/**
 * What links a shop to the kit in the folder beside its own, by path at `/lib/kit`: the shop's
 * manifest and lockfile, and the kit's manifest. Each test lays them where its project stands.
 */
export function shopAndKitTexts(): {
  readonly shop: string;
  readonly lock: string;
  readonly kit: string;
} {
  const kit = ['example.com/acme/kit', '1.0.0'] as const;
  return {
    shop: manifest('example.com/acme/shop', '1.0.0', '"/lib/kit": Source.Path(dir: "../kit")'),
    lock: lockTextOf([['/lib/kit', pathLockedOf(...kit, '../kit')]]),
    kit: manifest(...kit),
  };
}
