/**
 * The std parsed once for every program a process builds. Sharing goes through `buildProgram`'s own
 * `previous`, so a caller sees it, and one needing std trees of its own asks for them.
 */

import { buildProgram, type Program } from '../compiler/program/program.ts';
import type { SideProgramRunner } from '../definition/run/side-programs.ts';
import { memo } from '../foundation/structures/memo/index.ts';
import { stdEnvironment } from './stdlib-loader.ts';

/** A program of the std modules every program loads and nothing else, parsed anew. */
export function stdAlone(sideRunner: SideProgramRunner): Program {
  return buildProgram({ roots: [], ...stdEnvironment(), sideRunner });
}

const parsedStds = new WeakMap<SideProgramRunner, Program>();

/**
 * `stdAlone`, parsed once per runner, of which a process has one: the `previous` of a program with
 * none of its own, whose std trees it shares. A process builds several, a package's manifest, its
 * lockfile and its modules.
 */
export function stdBase(sideRunner: SideProgramRunner): Program {
  return memo(parsedStds, sideRunner, () => stdAlone(sideRunner));
}
