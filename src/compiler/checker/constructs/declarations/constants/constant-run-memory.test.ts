/**
 * A constant's run lets go of the program it was compiled into. A checker keeps what each run gave
 * as long as it lives; keeping the program beside it, megabytes of a table's, ran a module of a few
 * hundred tables out of heap (docs/work/done/compile-time-functions/plan.md, P1a).
 */

import { describe, expect, it } from 'vitest';
import { collectWhile } from '../../../../../../test/garbage.ts';
import type { SideProgramRunner } from '../../../../../definition/run/side-programs.ts';
import { testSideRunner } from '../../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { diagnose } from '../../../../compile.ts';
import type { Program } from '../../../../program/program.ts';

/** The tests' runner, told of every program it ran that nothing holds any more. */
function watchingRunner() {
  let ran = 0;
  let collected = 0;
  const registry = new FinalizationRegistry(() => {
    collected += 1;
  });
  const runner: SideProgramRunner = {
    run: (program) => {
      ran += 1;
      registry.register(program.definition, undefined);
      return testSideRunner.run(program);
    },
  };
  /** How many programs ran, and how many of them something still holds once garbage is collected. */
  const programs = async () => {
    await collectWhile(() => collected < ran, 20);
    return { ran, held: ran - collected };
  };
  return { runner, programs };
}

const main = (second: number) =>
  `fn twice(n: Int) -> Int: n * 2\nconst a = twice(1)\nconst b = twice(${second})\n`;

describe("a constant's run", () => {
  it('holds no compiled program once run, in a revision and in the one an edit makes', async () => {
    const { runner, programs } = watchingRunner();
    const checked = (second: number, previous?: Program) => {
      const program = stdProgramOf({ main: main(second) }, previous, ['main'], runner);
      expect([...diagnose(program).values()].flatMap(({ diagnostics }) => diagnostics)).toEqual([]);
      return program;
    };
    const first = checked(2);
    expect(await programs()).toEqual({ ran: 2, held: 0 });
    const edited = checked(3, first);
    const after = await programs();
    expect(after.ran).toBeGreaterThan(2);
    expect(after.held).toBe(0);
    // Both revisions, and what their checkers keep, are alive while the programs are counted.
    expect([first, edited]).toHaveLength(2);
  });
});
