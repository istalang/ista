/**
 * The project's own files as `ista dev`'s page edits them (docs/arch/playground.md, Editing): what
 * the disk holds of each, listed for the page, and a text of the page's written to one.
 *
 * - **A file is the project's own by where its module lies** (`isOfLibrary`), the one test every
 *   `.ista` file is told by: a library's and the std's are never listed, so never written.
 * - **Only a file listed is written, found by the name it was listed under.** The page's word is
 *   a key into what this server listed, never a path: `../x`, an absolute path, a library's file
 *   and one never listed are all the same miss. A file listed once stays one while it is on the
 *   disk, so an import taken away in another file does not strand what was typed in it.
 * - **Nothing outside the project's folder is written, whatever a link leads to:** a file is
 *   listed, and written, only where it really lies under the root, links followed.
 * - **A write is of the text the page read:** it names the digest of the disk's text its edit is
 *   of, and one made over another text is refused, the disk's change not written over unseen.
 * - Written in place, never a new file moved over the old: a link, the file's rights and whoever
 *   watches it by its inode keep it.
 */

import { lstatSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isOfLibrary } from '../../../../foundation/language/names/code-owner.ts';
import { digestOfText } from '../../../../playground/build/program-builds.ts';
import type { DiskText, ProjectOnDisk } from '../../../../playground/protocol/build-shown.ts';
import type { Commands } from '../../../../playground/protocol/page-commands.ts';
import { orNothing } from '../../../../project/errno.ts';
import type { ProjectBuilds } from './project-builds.ts';

/** `path` with every link in it followed; undefined where nothing is there. */
const realOf = (path: string): string | undefined => orNothing(() => realpathSync(path));

/** Whether `path`, links followed, is the folder `root` or lies under it, links followed. */
function liesIn(path: string, root: string): boolean {
  const [real, realRoot] = [realOf(path), realOf(root)];
  return (
    real !== undefined &&
    realRoot !== undefined &&
    (real === realRoot || real.startsWith(realRoot + sep))
  );
}

/**
 * Whether a write at `file` stays in the folder `root`: what is there, a link's end, lies in it;
 * where nothing is there, the folder it would be made in does. A link whose end is gone is
 * something there, and leads nowhere known.
 */
const staysIn = (file: string, root: string): boolean =>
  liesIn(orNothing(() => lstatSync(file)) === undefined ? dirname(file) : file, root);

/** The text the disk holds at `file`; none where no file is there. */
function diskText(file: string): DiskText | undefined {
  const text = orNothing(() =>
    lstatSync(file).isDirectory() ? undefined : readFileSync(file, 'utf8'),
  );
  return text === undefined ? undefined : { text, digest: digestOfText(text) };
}

export class ProjectEdits {
  readonly #builds: Pick<ProjectBuilds, 'files' | 'root'>;
  /** Every file listed so far, by the name it was listed under: where it lies. */
  readonly #listed = new Map<string, string>();
  /** How the files listed stood on the disk as `moved` last looked. */
  #stood = '';

  /** The edits of the project `builds` reads. */
  constructor(builds: Pick<ProjectBuilds, 'files' | 'root'>) {
    this.#builds = builds;
  }

  /** Lists each file of the project's own the program now reads; the module the program is rooted at, by its path. */
  #list(): string | undefined {
    const { files, entry } = this.#builds.files();
    for (const { path, module } of files) {
      if (!isOfLibrary(module)) {
        this.#listed.set(path, resolve(this.#builds.root, path));
      }
    }
    return files.find(({ module }) => module === entry)?.path;
  }

  /**
   * Whether the files listed stand on the disk otherwise than when this was last asked: which
   * there are, or one's time or size, a look at each and no reading. The one telling of "a file
   * a page may edit moved", a file no module imports any more among them.
   */
  moved(): boolean {
    this.#list();
    const stands = [...this.#listed]
      .map(([path, file]) => {
        const there = orNothing(() => statSync(file));
        return `${path}\0${there?.mtimeMs}\0${there?.size}`;
      })
      .join('\n');
    const isMoved = stands !== this.#stood;
    this.#stood = stands;
    return isMoved;
  }

  /** The project's own files as the disk holds them now. */
  readonly files = (): ProjectOnDisk => {
    const { root } = this.#builds;
    const main = this.#list();
    const held = [...this.#listed].flatMap(([path, file]) => {
      const text = liesIn(file, root) ? diskText(file) : undefined;
      return text === undefined ? [] : [[path, text] as const];
    });
    return {
      root: pathToFileURL(root).href,
      main,
      files: Object.fromEntries(held),
    };
  };

  /** Writes the page's text of a file listed, where the disk still holds the text it is an edit of. */
  readonly save = ({
    file: named,
    text,
    of,
  }: Commands['save']['command']): Commands['save']['result'] => {
    const file = this.#listed.get(named);
    if (file === undefined) {
      throw new Error(`'${named}' is no file of the project: nothing was written.`);
    }
    if (!staysIn(file, this.#builds.root)) {
      throw new Error(`'${named}' lies outside the project's folder: nothing was written.`);
    }
    if (diskText(file)?.digest !== of) {
      throw new Error(
        `'${named}' changed on the disk since the page read it: nothing was written.`,
      );
    }
    writeFileSync(file, text);
    return { digest: digestOfText(text) };
  };
}
