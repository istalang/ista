/**
 * A failure's message as a person reads it. The message is the program's own text, or the
 * runtime's, which names a function by its qualified name (`The host's /pkg/mail.send rejected`),
 * where a person reads the name its author wrote.
 *
 * - **Only what the build lists as a function is renamed,** each start and each extern of its
 *   interface, by its exact qualified name: a message is free text, and a path in it that is no
 *   function's stays. Rejected: a pattern over the text, which would rename whatever looks like
 *   a module's path.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import { functionName, qualifiedName } from '../../kit/words/function-name.ts';

/** What a name goes on with: `/pkg/mail.send` is no part of `/pkg/mail.sender` or `/x/pkg/mail.send`. */
const ofName = /[\w/.]/u;
const ofNameAfter = /\w/u;

/** The qualified names of the functions `described` lists, the longest first: one may begin another. */
function namesOf(described: ProgramInterface | undefined): readonly string[] {
  const keys = [...(described?.starts ?? []), ...(described?.externs ?? [])].map(({ key }) => key);
  return [...new Set(keys.map(qualifiedName))].sort((one, other) => other.length - one.length);
}

/** The one of `names` standing at `at` in `message`, as a whole name. */
function nameAt(message: string, at: number, names: readonly string[]): string | undefined {
  if (at > 0 && ofName.test(message.charAt(at - 1))) {
    return undefined;
  }
  return names.find(
    (each) => message.startsWith(each, at) && !ofNameAfter.test(message.charAt(at + each.length)),
  );
}

/** `message` with each function `described` lists named as its author wrote it. */
export function failureWords(message: string, described: ProgramInterface | undefined): string {
  const names = namesOf(described);
  let said = '';
  let at = 0;
  while (at < message.length) {
    const name = nameAt(message, at, names);
    said += name === undefined ? message.charAt(at) : functionName(name);
    at += name?.length ?? 1;
  }
  return said;
}
