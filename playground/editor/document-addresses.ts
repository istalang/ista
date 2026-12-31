/**
 * A project's files as documents, for the editor and its language server alike: a file is named
 * by its path from the project's root, as a build names it (`main.ista`, `../library/a.ista`),
 * and its document by an address under the root's own, wherever a shell's root lies (a page's in
 * memory, `ista dev`'s on the disk).
 *
 * A std module's file is named by its document's address already (`std:time.ista`), which is no
 * file's: both ways leave it as it is.
 */

/** A project's files and the documents they are, each way. */
export interface DocumentAddresses {
  /** The document of the file at `file`; one named by a document's address already, by that. */
  readonly documentOf: (file: string) => string;
  /** The file of the document at `address`; the address itself where it is no file. */
  readonly fileOf: (address: string) => string;
}

const scheme = 'file:';

/** An address, where a file's path is none: `std:time.ista`. */
const addressed = /^[a-z][a-z0-9+.-]*:/iu;

/** The parts of an address's path, as a file's path spells them. */
const partsOf = (path: string): readonly string[] =>
  path.split('/').filter(Boolean).map(decodeURIComponent);

/** The documents of the files of the project whose root folder is at the address `root`. */
export function documentAddresses(root: string): DocumentAddresses {
  const base = root.endsWith('/') ? root : `${root}/`;
  const rootParts = partsOf(new URL(base).pathname);
  return {
    documentOf: (file) =>
      addressed.test(file)
        ? file
        : new URL(file.split('/').map(encodeURIComponent).join('/'), base).href,
    fileOf: (address) => {
      const parsed = URL.parse(address);
      if (parsed?.protocol !== scheme) {
        return address;
      }
      const parts = partsOf(parsed.pathname);
      const shared = rootParts.findIndex((part, at) => parts[at] !== part);
      const kept = shared === -1 ? rootParts.length : shared;
      return [...rootParts.slice(kept).map(() => '..'), ...parts.slice(kept)].join('/');
    },
  };
}
