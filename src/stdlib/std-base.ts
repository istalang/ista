/**
 * The std parsed once for every program a process builds. Sharing goes through `buildProgram`'s own
 * `previous`, so a caller sees it, and one needing std trees of its own asks for them.
 */

import { loadModules, type ParsedModules } from '../compiler/program/program.ts';
import { stdEnvironment } from './stdlib-loader.ts';

/** The std modules every program loads and nothing else, parsed anew. */
export function stdAlone(): ParsedModules {
  return { modules: loadModules({ roots: [], ...stdEnvironment() }) };
}

let parsedStd: ParsedModules | undefined;

/**
 * `stdAlone`, parsed once per process: the `previous` of a program with none of its own, whose std
 * trees it shares. A process builds several, a package's manifest, its lockfile and its modules.
 */
export function stdBase(): ParsedModules {
  parsedStd ??= stdAlone();
  return parsedStd;
}
