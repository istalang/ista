/**
 * One program of a project holding several: an editor's workspace loads every file of a project,
 * and a build is of one entry's modules.
 *
 * - **Taken out, never loaded again:** its trees are the whole's own, so nothing is read or parsed
 *   twice, and a build is of exactly what the editor shows.
 * - **The whole itself where it holds nothing more,** so what was derived from it (its checker)
 *   serves the build too: a project of one program is checked once.
 * - What a build lists of a program (its starts, its host externs) is of its modules only, never
 *   of another program's of the same project.
 */

import type { ModuleId } from '../../compiler/program/module-ids.ts';
import { modulesLoadedWith } from '../../compiler/program/modules.ts';
import type { Program } from '../../compiler/program/program.ts';
import { memo } from '../../foundation/structures/memo/index.ts';

const alone = new WeakMap<Program, Map<ModuleId, Program>>();

/** The program of `module` alone, taken out of `program`; `program` itself where that is all it holds. */
export function programRootedAt(program: Program, module: ModuleId): Program {
  const rooted = memo(alone, program, () => new Map<ModuleId, Program>());
  return memo(rooted, module, () => {
    const loaded = modulesLoadedWith(program, module);
    return loaded.size === program.modules.size
      ? program
      : {
          ...program,
          roots: [module],
          modules: new Map([...program.modules].filter(([id]) => loaded.has(id))),
        };
  });
}
