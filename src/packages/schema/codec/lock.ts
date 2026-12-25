/**
 * The lockfile's values (proposal 18, `package-lock.ista`): a `Lock`, its `Locked` entries and their
 * `Pinned` sources, each one table read from the lock's data and written back (codec.ts), so the
 * schema's lock has one TypeScript home. A pin names a full commit and a content hash, so it never
 * moves; entries are written in the order of their copy paths' code units, so a lock written again
 * for an unchanged resolution is the same text (`lockText`).
 */

import {
  type CopyPath,
  copyAt,
  linkKeyOf,
} from '../../../foundation/language/names/package-paths.ts';
import type { ConstantData, DataPath } from '../../../foundation/language/values/constant-data.ts';
import { compareOrdered } from '../../../foundation/language/values/order.ts';
import { isFullCommit, type Lock, type Locked, type Pinned } from '../../lock.ts';
import { type Decoded, Decoding } from '../data-decoding.ts';
import { packageDiagnostics } from '../diagnostics.ts';
import { schemaModuleText } from '../schema-text.ts';
import { anyText, checked, mapOf, struct, textOf, variants } from './codec.ts';
import { packageName, packageVersion } from './manifest.ts';
import { localFolder, repositoryFolder } from './source.ts';

/** The constant a lockfile exports. */
export const lockConstant = 'lock';

const sha256Hex = /^[0-9a-f]{64}$/u;

const pinnedCodec = variants<Pinned>('Pinned', {
  git: [
    'Git',
    {
      url: anyText,
      ref: anyText,
      dir: repositoryFolder,
      // A full commit name, so a pin never moves as a branch would.
      commit: textOf(
        checked(
          (name) => (isFullCommit(name) ? name : undefined),
          packageDiagnostics.invalidCommit,
        ),
      ),
      // As `contentHash` writes one.
      hash: textOf(
        checked(
          (hash) => (sha256Hex.test(hash) ? hash : undefined),
          packageDiagnostics.invalidHash,
        ),
      ),
    },
  ],
  path: ['Path', { dir: localFolder }],
});

const lockCodec = struct<{ readonly packages: Lock }>('Lock', {
  packages: mapOf(
    copyPathAt,
    struct<Locked>('Locked', { name: packageName, version: packageVersion, source: pinnedCodec }),
  ),
});

/** The lock the `const lock` data states. */
export function decodeLock(data: ConstantData): Decoded<Lock> {
  const decoding = new Decoding();
  return decoding.decoded(lockCodec.read(decoding, data, [])?.packages);
}

/** The source of the lockfile stating `lock`, formatted. */
export function lockText(lock: Lock): string {
  const packages = new Map([...lock].sort(([first], [second]) => compareOrdered(first, second)));
  return schemaModuleText(lockConstant, lockCodec.write({ packages }));
}

function copyPathAt(decoding: Decoding, text: string, path: DataPath): CopyPath | undefined {
  const reading = linkKeyOf(text);
  return reading.kind === 'key'
    ? copyAt(reading.key)
    : decoding.report(path, (span) => packageDiagnostics.invalidCopyPath(span, text));
}
