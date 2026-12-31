/**
 * A build and the project it was made of, as a page reads them (page-events.ts, `build`), and the
 * project's own files as `ista dev` lists them to a page that edits them (page-commands.ts,
 * `files` and `save`; docs/arch/playground.md, Editing).
 */

import type { ProgramInterface } from '../../definition/formats/interface.ts';

/** The project as it was last read, whether what was made of it is in use or failed. */
export interface ProjectShown {
  /** The module the program is rooted at. */
  readonly entry: string;
  /** Its packages, the linked ones among them, by their canonical paths. */
  readonly packages: ProgramInterface['packages'];
  /** Each source file and the module it is, whose path says whose it is: a library's is never the person's to edit. */
  readonly files: readonly {
    readonly path: string;
    readonly module: string;
  }[];
}

/** A build as a page reads it. */
export interface BuildShown {
  readonly number: number;
  readonly interface: ProgramInterface;
  /** The start key of the program's `main`, where it has one. */
  readonly main: string | undefined;
  /** Its source files, as the project's own are told. */
  readonly files?: ProjectShown['files'];
}

/** A text of a file on the disk, with the digest that tells it from another text of the file. */
export interface DiskText {
  readonly text: string;
  readonly digest: string;
}

/** A project's own files as its disk holds them, for a page that edits them. */
export interface ProjectOnDisk {
  /** The address of the project's root folder, which its files' documents lie under. */
  readonly root: string;
  /** The file the program begins in, by the path a build names it; none where nothing names a program. */
  readonly main: string | undefined;
  /** Each file a page may write, by the path a build names it. */
  readonly files: Readonly<Record<string, DiskText>>;
}
