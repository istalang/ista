/**
 * `@istalang/ista/compiler`: what a tool embedding the compiler imports, a browser's too. It names
 * units of several modules, so it is the entry's one barrel (biome.jsonc), and nothing inside the
 * package imports through it.
 *
 * A program is assembled from texts (`programOverStd`), its constants' calls run on a runner the
 * tool makes (`sideProgramRunner`, on `@istalang/ista/stdlib`'s natives), then diagnosed or
 * compiled, and the Definition written as the module a host starts (`builtModule`).
 */

export { builtModule } from '../codegen/build/built-module.ts';
export { sideProgramRunner } from '../runtime/host/side-program.ts';
export { programOverStd, type StdProgramOptions } from '../stdlib/std-program.ts';
export { type BuildRequest, compileProgram, diagnose } from './compile.ts';
export { type ModuleId, projectModuleId } from './program/module-ids.ts';
export type { LocatedModule, ModuleLoader, Program } from './program/program.ts';
