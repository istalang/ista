/**
 * `ista verify`: check the root package's `vendor/` against its lock (proposal 18, Vendoring),
 * typically in CI, so a hand edit to a vendored file is caught. Each fetched copy's folder is
 * judged as the loader judges it (project/vendor/vendored.ts `vendoredStateOf`: missing, holding a
 * symbolic link, differing from its hash, or intact), and its manifest must name the lock's name
 * and version. A package folder no entry names is reported too, since `ista vendor` would prune it.
 *
 * Exit codes: 0 when `vendor/` matches the lock; 1 when it doesn't, or the lock doesn't read.
 */

import type { CopyPath } from '../../../foundation/language/names/package-paths.ts';
import { things } from '../../../foundation/text/counted.ts';
import { packageFolderOf } from '../../../packages/hash.ts';
import type { Locked } from '../../../packages/lock.ts';
import { lockFileName, packageRootOf } from '../../../project/package-root.ts';
import {
  type PackageReading,
  readLock,
  readManifest,
} from '../../../project/packages/manifests.ts';
import { vendoredFolderOf } from '../../../project/vendor/vendored.ts';
import { vendoredStateOf } from '../../../project/vendor/vendored-state.ts';
import {
  type CliEnvironment,
  type CommandDefinition,
  type ExitCode,
  exitCodes,
} from '../../command.ts';
import { PackageError, reportingPackageErrors } from './vendoring/package-error.ts';
import { linkRefusal } from './vendoring/staged-package.ts';
import { vendoredFolders } from './vendoring/vendor-folders.ts';

export const defineVerifyCommand: CommandDefinition = (cli, { environment, exitWith }) => {
  cli
    .command('verify')
    .description('check vendor/ against package-lock.ista')
    .action(async () => {
      const sideRunner = await environment.sideRunner();
      exitWith(
        reportingPackageErrors(environment, () =>
          verify(environment, { files: environment.files, sideRunner }),
        ),
      );
    });
};

function verify(environment: CliEnvironment, reading: PackageReading): ExitCode {
  const root = packageRootOf(environment.cwd, reading.files);
  const lock = readLock(root, reading);
  if (lock.kind === 'invalid') {
    throw new PackageError(`${lockFileName} has errors.`, { program: lock.program });
  }
  const fetched = [...(lock.kind === 'read' ? lock.value : [])].filter(
    ([, locked]) => locked.source.kind === 'git',
  );
  const folders = new Set(fetched.map(([, locked]) => packageFolderOf(locked)));
  const problems = [
    ...fetched.flatMap(([copy, locked]) => problemsOf(root, copy, locked, reading)),
    ...vendoredFolders(root)
      .filter((folder) => !folders.has(folder))
      .map((folder) => `${folder} is vendored but locked by no entry; \`ista vendor\` prunes it.`),
  ];
  if (problems.length > 0) {
    throw new PackageError(problems.join('\n'));
  }
  environment.write(`Verified ${folders.size} vendored ${things(folders.size, 'package')}.\n`);
  return exitCodes.clean;
}

/** What is wrong with the folder a fetched copy is vendored in, as the one judgement of it says. */
function problemsOf(
  root: string,
  copy: CopyPath,
  locked: Locked,
  reading: PackageReading,
): readonly string[] {
  const folder = packageFolderOf(locked);
  const state = vendoredStateOf(root, locked);
  switch (state.kind) {
    case 'missing':
      return [`${copy}: ${folder} is missing; \`ista vendor\` fetches it.`];
    case 'linked':
      return [`${copy}: ${linkRefusal(state.link)}`];
    case 'differs':
      return [
        `${copy}: ${folder} differs from what was vendored.`,
        ...misnamed(root, copy, locked, reading),
      ];
    case 'intact':
      return misnamed(root, copy, locked, reading);
    default:
      return state satisfies never;
  }
}

/** The problem when the manifest in `locked`'s folder names another package or version. */
function misnamed(
  root: string,
  copy: CopyPath,
  locked: Locked,
  reading: PackageReading,
): readonly string[] {
  const manifest = readManifest(vendoredFolderOf(root, locked), reading);
  const named =
    manifest.kind === 'read' &&
    manifest.value.name === locked.name &&
    manifest.value.version === locked.version;
  return named
    ? []
    : [
        `${copy}: ${packageFolderOf(locked)} isn't ${locked.name} ${locked.version} as the lock says.`,
      ];
}
