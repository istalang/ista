/**
 * A `Source`, where a manifest's link comes from (proposal 18, `/std/package`), as one table read
 * from a manifest's data and written back (codec.ts). A Git `dir` is a folder inside its repository
 * and a `Path`'s is relative to the manifest, each in its normal form (../../folders.ts); a
 * symlink's target is a link key (`linkKeyAt`). A Git `dir` at its default is left out when written.
 */

import { type LinkKey, linkKeyOf } from '../../../foundation/language/names/package-paths.ts';
import type { DataPath } from '../../../foundation/language/values/constant-data.ts';
import { joinedFolder, repositoryFolderOf } from '../../folders.ts';
import type { Source } from '../../manifest.ts';
import type { Decoding } from '../data-decoding.ts';
import { packageDiagnostics } from '../diagnostics.ts';
import { anyText, checked, defaulted, textOf, variants } from './codec.ts';

/** A package's folder inside its Git repository. */
export const repositoryFolder = textOf(
  checked(repositoryFolderOf, packageDiagnostics.invalidFolder),
);

/** A `Path`'s folder: relative to the manifest's own folder, in its normal form. */
export const localFolder = textOf(
  checked((dir) => joinedFolder('', dir), packageDiagnostics.invalidFolder),
);

export const sourceCodec = variants<Source>('Source', {
  git: ['Git', { url: anyText, ref: anyText, dir: defaulted(repositoryFolder) }],
  path: ['Path', { dir: localFolder }],
  symlink: ['Symlink', { path: textOf(linkKeyAt) }],
});

/** `text` as a link key, reported at `path` when it is none. */
export function linkKeyAt(decoding: Decoding, text: string, path: DataPath): LinkKey | undefined {
  const reading = linkKeyOf(text);
  switch (reading.kind) {
    case 'key':
      return reading.key;
    case 'malformed':
      return decoding.report(path, (span) => packageDiagnostics.malformedLinkKey(span, text));
    case 'reservedRoot':
      return decoding.report(path, (span) => packageDiagnostics.reservedLinkKey(span, text));
    default:
      return reading satisfies never;
  }
}
