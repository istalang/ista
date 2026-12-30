/** A build and the project it was made of, as a page reads them (page-events.ts, `build`). */

import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { CodeOwner } from '../../foundation/language/names/code-owner.ts';

/** The project as it was last read, whether what was made of it runs, is offered or failed. */
export interface ProjectShown {
  /** The module the program is rooted at. */
  readonly entry: string;
  /** Its packages, the linked ones among them, by their canonical paths. */
  readonly packages: ProgramInterface['packages'];
  /** Each source file and the module it is, and whose it is: a library's is never the person's to edit. */
  readonly files: readonly {
    readonly path: string;
    readonly module: string;
    readonly whose: CodeOwner;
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
