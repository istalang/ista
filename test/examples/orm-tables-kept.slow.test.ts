/**
 * Checking many tables kept in constants compiles each function their programs share once: a table
 * and its query are three programs (examples/orm/table-modules.ts), each reaching some 140
 * functions, nearly all of them another's too, the library's and the std's at its types. Counted,
 * never timed: how many function entries the programs lowered themselves, and how many their runs
 * wrote as JavaScript, against how many distinct ones they hold together.
 *
 * - **Lowered** is counted where an entry is lowered, by the evaluator's seam; **written** where a
 *   program is run, as each of its code entries whose kept code (`SideProgram.written`) isn't
 *   there yet.
 * - What no layer keeps is lowered and written once a program (docs/arch/definition.md): its own
 *   call, and each entry reading an `any` type's variants, which names them by a place that is
 *   the program's own. Those two fill the limit: lowered stands at 1.19 times the distinct,
 *   written at 1.13, so a count past it is more such readers, or a function kept no more: look
 *   which keys are lowered again.
 */

import { expect, it } from 'vitest';
import { inConstants } from '../../examples/orm/table-modules.ts';
import { inProcessSideRunner } from '../../src/cli/commands/side-runs/runners.ts';
import { checkProgram } from '../../src/compiler/checker/wiring/program/program-checking.ts';
import { constantEvaluatorOf } from '../../src/compiler/lowering/synthesized/side-programs/constant-evaluator.ts';
import { projectModuleId } from '../../src/compiler/program/module-ids.ts';
import type { SideProgramRunner } from '../../src/definition/run/side-programs.ts';
import { isError } from '../../src/foundation/diagnostics/diagnostic.ts';
import { diskFiles } from '../../src/project/files/disk-files.ts';
import { loadProject } from '../../src/project/project.ts';
import { findProjectSources } from '../../src/project/sources.ts';
import { longTestTimeout } from '../timeouts.ts';
import { ormProject } from './orm-projects.test-kit.ts';

it('lowers and writes each function the tables share once', {
  timeout: longTestTimeout,
}, async () => {
  const folder = ormProject({ 'tables.ista': inConstants });
  const runner = await inProcessSideRunner();
  const distinct = { functions: new Set<bigint>(), code: new Set<bigint>() };
  let wrote = 0;
  const counting: SideProgramRunner = {
    run: (side) => {
      const { functions, functionKeys } = side.definition;
      functions.forEach((entry, index) => {
        const key = functionKeys[index] ?? 0n;
        distinct.functions.add(key);
        if (entry.kind === 'code') {
          distinct.code.add(key);
          wrote += side.written?.get(key)?.written === undefined ? 1 : 0;
        }
      });
      return runner.run(side);
    },
  };
  const { program } = loadProject(folder, findProjectSources(folder, diskFiles), {
    files: diskFiles,
    sideRunner: counting,
  });
  let lowered = 0;
  const checker = checkProgram(program, {
    evaluatorOf: constantEvaluatorOf(counting, () => {
      lowered += 1;
    }),
  });
  expect(checker.diagnosticsOf(projectModuleId('tables')).filter(isError)).toEqual([]);
  expect(distinct.functions.size).toBeGreaterThan(2000);
  expect(lowered / distinct.functions.size).toBeLessThan(1.2);
  expect(wrote / distinct.code.size).toBeLessThan(1.2);
});
