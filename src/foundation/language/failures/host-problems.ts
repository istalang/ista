/**
 * What is wrong with a program's host modules (§17.3), in the words every place saying it uses:
 * the manifest's check, which reports it as a diagnostic at the later module's place, and each
 * runner that composes the modules (runtime/host/boundary/host-modules.ts `hostProblemWords`).
 */

/** The host `host` implements the extern `key`, which `other`, listed before it, does too. */
export function repeatedExternWords(host: string, key: string, other: string): string {
  return `'${host}' implements ${key}, which '${other}' does too.`;
}
