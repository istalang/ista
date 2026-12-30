/** A build and the project it was made of, as a page reads them (page-events.ts, `build`). */

import type { ProgramInterface } from '../../definition/formats/interface.ts';

/** The project as it was last read, whether what was made of it runs, is offered or failed. */
export interface ProjectShown {
  /** The module the program is rooted at. */
  readonly entry: string;
  /** Its packages, the linked ones among them, by their canonical paths. */
  readonly packages: ProgramInterface['packages'];
  /** Each source file and the module it is, a library's saying so: never the person's to edit. */
  readonly files: readonly {
    readonly path: string;
    readonly module: string;
    readonly library?: true;
  }[];
}

/** A build as a page reads it. */
export interface BuildShown {
  readonly number: number;
  readonly interface: ProgramInterface;
  /** The start key of the program's `main`, where it has one. */
  readonly main: string | undefined;
  /**
   * Each source file, the module it is, as a `Site` names it, and whether it changed
   * since the build that is running. A library's are among them, each saying so, as its sites
   * do: shown as any file is, never the person's to edit.
   */
  readonly files?: readonly {
    readonly path: string;
    readonly module: string;
    readonly changed: boolean;
    readonly library?: true;
  }[];
}
