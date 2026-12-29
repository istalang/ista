/**
 * The toolchain's version, as its npm manifest states it: what `ista --version` prints, what a
 * package's `ista` range is checked against (proposal 18), and what decides whether persisted
 * spellings may still change (test/golden/extern-keys.test.ts). It is fixed for the process, so it
 * is read once: the language server loads a project at every edit.
 */

import manifest from '../../../package.json' with { type: 'json' };

/** The toolchain's version. */
export function toolchainVersion(): string {
  return manifest.version;
}
