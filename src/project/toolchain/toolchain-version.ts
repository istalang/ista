/**
 * The toolchain's version, as its npm manifest states it: what `ista --version` prints, what a
 * package's `ista` range is checked against (proposal 18), and what decides whether persisted
 * spellings may still change (test/golden/extern-keys.test.ts). It is imported with
 * the manifest, as data: a bundle for a browser then holds it, where no file is read.
 */

import manifest from '../../../package.json' with { type: 'json' };

/** The toolchain's version. */
export function toolchainVersion(): string {
  return manifest.version;
}
