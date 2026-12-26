/**
 * Programs checked over the real side runner, counting the side programs it runs: what a test of
 * the values the build computes (§5.1) asserts that no diagnostic shows, a value read with no run
 * and a run made once.
 */

import type { SideProgramRunner } from '../../../../definition/run/side-programs.ts';
import { codesIn } from '../../../../foundation/diagnostics/diagnostic.test-kit.ts';
import type { ConstantData } from '../../../../foundation/language/values/constant-data.ts';
import { testSideRunner } from '../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../compile.ts';
import { programModule } from '../../../program/modules.ts';
import { idOf } from '../../../program/program.test-kit.ts';
import { topLevelConstant } from '../../../syntax/statements/top-level-constants.ts';
import { dataOf } from '../../surface/declared/constants/constant-data.ts';

/** The tests' runner, counting the side programs it runs. */
export function countingRunner() {
  let runs = 0;
  const runner: SideProgramRunner = {
    run: (program) => {
      runs += 1;
      return testSideRunner.run(program);
    },
  };
  return { runner, runs: () => runs };
}

/** `files` checked on a counting runner: its program, the codes every module reports, its runs. */
function checked(files: Record<string, string>) {
  const { runner, runs } = countingRunner();
  const program = stdProgramOf(files, undefined, Object.keys(files), runner);
  const codes = codesIn([...diagnose(program).values()].flatMap(({ diagnostics }) => diagnostics));
  return { program, codes, runs: runs() };
}

/** The codes every module of `files` reports, and how many of its values ran. */
export function checkedAcross(files: Record<string, string>) {
  const { codes, runs } = checked(files);
  return { codes, runs };
}

/** `main` checked alone: its codes, its runs, and the value of each of its constants by name. */
export function checkedValues(main: string) {
  const { codes, runs, program } = checked({ main });
  const checker = checkerOf(program);
  const module = idOf('main');
  return {
    codes,
    runs,
    /** The value of the constant `name`, as tools read it; undefined where it has none. */
    constant: (name: string): ConstantData | undefined => {
      const declared = topLevelConstant(programModule(program, module).tree, name);
      const form = declared && checker.constantNamed(module, declared.name)?.form;
      return form === undefined ? undefined : dataOf(form, checker);
    },
  };
}
