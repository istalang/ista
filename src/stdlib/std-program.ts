/**
 * A program over the std library, from the texts an app names: the one place a toolchain app
 * assembles a program, so every app hands the compiler the same std loader, roles and literals
 * (stdlib-loader.ts `stdEnvironment`) and shares the std's trees (std-base.ts).
 *
 * - An app gives what is its own: the roots, each a text under its module's id, the loaders of
 *   what isn't std (a project's files, an editor's documents over them), and what runs the code
 *   its build runs. A project on disk, a manifest read alone, a documented example and an editor's
 *   workspace are all this, differing in their roots and loaders only.
 * - The std's trees are shared by default, as parsing them is most of a small program's loading;
 *   a caller measuring that parse, or holding an earlier program of its own, names its `previous`.
 */

import {
  buildProgram,
  type ModuleLoader,
  type ParsedModules,
  type Program,
  type ProgramOptions,
} from '../compiler/program/program.ts';
import { stdBase } from './std-base.ts';
import { type StdSources, stdEnvironment } from './stdlib-loader.ts';

/** What a program over the std is made from: a program's options, the std's part left to the entry. */
export interface StdProgramOptions
  extends Omit<ProgramOptions, 'loaders' | 'roles' | 'stdLiterals'> {
  /** The loaders of what isn't std, such as a project's files; none by default. */
  readonly loaders?: readonly ModuleLoader[];
  /** Std module sources in place of the shipped ones, for the loader and the roles alike. */
  readonly std?: StdSources | undefined;
  /** The program whose unchanged trees this one reuses; by default the std's (`stdBase`). */
  readonly previous?: ParsedModules | undefined;
}

/** The program of `options`' roots over the std library, reusing what it can of `previous`. */
export function programOverStd({
  loaders = [],
  std,
  previous = stdBase(),
  ...own
}: StdProgramOptions): Program {
  return buildProgram({ ...own, ...stdEnvironment(loaders, std) }, previous);
}
