/**
 * The names a file or a folder of an edited project may have, and why one is refused, said beside
 * the field it is typed in (explorer-field.tsx).
 *
 * - **A file is a source,** so a name with no `.ista` gets it: nothing else is read of a project
 *   held in memory. Slashes make folders on the way, as VS Code's field does.
 * - **Letters, digits, `_`, `-` and `.`,** which an import path spells and a document's address
 *   writes as they are.
 * - Two names alike but for their capitals are one name: they are one file on many disks, and one
 *   document to Monaco's language client.
 */

const suffix = '.ista';
const part = /^[\w-][\w.-]*$/u;

/** What is typed for a file as its name, with the suffix every source has. */
export const fileNameOf = (typed: string): string =>
  typed === '' || typed.endsWith(suffix) ? typed : `${typed}${suffix}`;

/** Why nothing new may lie at `path` among what lies at `taken`; undefined where it may. */
export function whyNotAt(path: string, taken: readonly string[]): string | undefined {
  const parts = path.split('/');
  const name = parts.at(-1) ?? '';
  if (name === '' || name === suffix) {
    return 'Give it a name.';
  }
  if (!parts.every((each) => part.test(each))) {
    return 'A name has letters, digits, “_”, “-” and “.” alone.';
  }
  const lower = path.toLowerCase();
  if (taken.some((each) => each.toLowerCase() === lower)) {
    return `${name} is there already.`;
  }
  // A file is no folder: nothing lies beneath one.
  const within = taken.find((each) => lower.startsWith(`${each.toLowerCase()}/`));
  return within?.endsWith(suffix) === true ? `${within} is a file.` : undefined;
}
