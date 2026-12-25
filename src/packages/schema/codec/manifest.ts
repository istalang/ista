/**
 * A package's manifest values (proposal 18, `/std/package` `Package`): one table read from the
 * `const package` data, with every check its types can't state (a semver version, a Git name, a
 * toolchain range, a program's name and entry, a link key's form), and written back (codec.ts), so
 * the manifest's schema has one TypeScript home. Each problem names the path of the part that is
 * wrong, for the check to place at the code that wrote it (../manifest-check.ts). Names, versions
 * and keys are built through their own constructors (../../manifest.ts,
 * ../../../foundation/language/names/package-paths.ts), so a decoded value holds only canonical
 * forms; a field at its default is left out when written.
 */

import { satisfies, validRange } from 'semver';
import {
  importPathOf,
  modulePlaceOf,
  spelledImportPath,
} from '../../../foundation/language/names/import-paths.ts';
import { packageRoot } from '../../../foundation/language/names/path-segments.ts';
import type { ConstantData, DataPath } from '../../../foundation/language/values/constant-data.ts';
import {
  isProgramName,
  type Manifest,
  type PackageProgram,
  packageNameOf,
  versionOf,
} from '../../manifest.ts';
import { type Decoded, Decoding } from '../data-decoding.ts';
import { packageDiagnostics } from '../diagnostics.ts';
import { schemaModuleText } from '../schema-text.ts';
import {
  anyText,
  anyTexts,
  type Codec,
  checked,
  defaulted,
  mapOf,
  optionalText,
  struct,
  type TextReader,
  textOf,
} from './codec.ts';
import { linkKeyAt, sourceCodec } from './source.ts';

/** The constant a manifest exports. */
export const manifestConstant = 'package';

export const packageName = textOf(checked(packageNameOf, packageDiagnostics.invalidName));
export const packageVersion = textOf(checked(versionOf, packageDiagnostics.invalidVersion));

const programCodec = struct<PackageProgram>('Program', {
  main: textOf(checked(programModuleOf, packageDiagnostics.invalidProgramEntry)),
  hosts: defaulted(anyTexts),
});

/** A manifest's codec, its toolchain range read as `ista` reads it. */
const packageCodec = (ista: Codec<string>) =>
  struct<Manifest>('Package', {
    name: packageName,
    version: packageVersion,
    ista,
    license: anyText,
    description: defaulted(anyText),
    authors: defaulted(anyTexts),
    keywords: defaulted(anyTexts),
    homepage: optionalText,
    programs: defaulted(
      mapOf(
        checked(
          (name) => (isProgramName(name) ? name : undefined),
          packageDiagnostics.invalidProgramName,
        ),
        programCodec,
      ),
    ),
    // Two keys alike once normalized (`/lib/a`, `/lib/a/`) are one link written twice.
    links: defaulted(mapOf(linkKeyAt, sourceCodec, packageDiagnostics.duplicateLinkKey)),
  });

/** The manifest the `const package` data states, built with `toolchain`, the running version. */
export function decodeManifest(data: ConstantData, toolchain: string): Decoded<Manifest> {
  const decoding = new Decoding();
  const codec = packageCodec(textOf(toolchainRange(toolchain)));
  return decoding.decoded(codec.read(decoding, data, []));
}

/** The formatted source of the manifest stating `manifest`, its fields at their defaults left out. */
export function manifestText(manifest: Manifest): string {
  return schemaModuleText(manifestConstant, packageCodec(anyText).write(manifest));
}

/** Reads a toolchain range, which `toolchain`, the running version, satisfies. */
function toolchainRange(toolchain: string): TextReader<string> {
  return (decoding, range, path) => {
    if (validRange(range) === null) {
      return decoding.report(path, (span) => packageDiagnostics.invalidToolchainRange(span, range));
    }
    return satisfies(toolchain, range, { includePrerelease: true })
      ? range
      : decoding.report(path, (span) =>
          packageDiagnostics.unsupportedToolchain(span, range, toolchain),
        );
  };
}

/** The path to the program `name` in a manifest's data. */
function programPath(name: string): DataPath {
  return [
    { kind: 'field', name: 'programs' },
    { kind: 'entry', key: name },
  ];
}

/** The path to the entry module of the program `name` in a manifest's data. */
export function programEntryPath(name: string): DataPath {
  return [...programPath(name), { kind: 'field', name: 'main' }];
}

/** The path to the host of the program `name` at `index` in a manifest's data. */
export function programHostPath(name: string, index: number): DataPath {
  return [...programPath(name), { kind: 'field', name: 'hosts' }, { kind: 'item', index }];
}

/** `text` as a program's entry, a module of the package in its normal form; undefined for none. */
function programModuleOf(text: string): string | undefined {
  const path = importPathOf(text);
  const normal = path?.kind === 'absolute' ? spelledImportPath(path) : undefined;
  const place = normal === undefined ? undefined : modulePlaceOf(normal);
  return place?.copy === packageRoot && place.path.length > 0 ? normal : undefined;
}
