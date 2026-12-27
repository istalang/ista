/**
 * Constants of one snapshot share the code their calls reach: the second to call a function takes
 * over what the first's program lowered, reading none of its body (lowering/tables/kept/
 * snapshot-lowering.ts). It must still be computed again when that body changes, and what a
 * snapshot kept must go with it.
 */

import { describe, expect, it } from 'vitest';
import { collectWhile } from '../../../../../../test/garbage.ts';
import type { SideProgramRunner } from '../../../../../definition/run/side-programs.ts';
import type { WrittenSlot } from '../../../../../definition/run/written-functions.ts';
import { testSideRunner } from '../../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../../compile.ts';
import type { Program } from '../../../../program/program.ts';

const main = "from '/pkg/lib' import through\nconst a = through(1)\nconst b = through(2)\n";
const lib = (added: number) =>
  `fn helper(n: Int) -> Int: n + ${added}\nfn through(n: Int) -> Int: helper(n) * 2\n`;
const other = (given: number) => `fn unrelated() -> Int: ${given}\n`;

/** The tests' runner, keeping what each run gave and watching where the library's code is kept. */
function watchingRunner() {
  const gave: unknown[] = [];
  let watched = 0;
  let collected = 0;
  const seen = new WeakSet<WrittenSlot>();
  const registry = new FinalizationRegistry(() => {
    collected += 1;
  });
  const runner: SideProgramRunner = {
    run: (program) => {
      const { functions, functionKeys } = program.definition;
      functions.forEach(({ name }, index) => {
        const slot = program.written?.get(functionKeys[index] ?? 0n);
        if (name.startsWith('/pkg/lib.') && slot !== undefined && !seen.has(slot)) {
          seen.add(slot);
          watched += 1;
          registry.register(slot, undefined);
        }
      });
      const ends = testSideRunner.run(program);
      gave.push(...ends.map((end) => (end.kind === 'finished' ? end.value : end.kind)));
      return ends;
    },
  };
  /** How many slots of the library's code were kept, and how many something still holds. */
  const slots = async (expected: number) => {
    await collectWhile(() => watched - collected > expected, 20);
    return { watched, held: watched - collected };
  };
  return { runner, gave, slots };
}

/** The program of `main` over the library as `text`, beside `beside`, checked with no mistake. */
function checked(
  runner: SideProgramRunner,
  { text, beside = other(7) }: { readonly text: string; readonly beside?: string },
  previous?: Program,
): Program {
  const program = stdProgramOf({ main, lib: text, other: beside }, previous, ['main'], runner);
  // Its checker takes over what the previous one's computed, as an editor's does after an edit.
  checkerOf(program, { previous });
  const found = [...diagnose(program).values()].flatMap(({ diagnostics }) => diagnostics);
  if (found.length > 0) {
    throw new Error(`The program holds a mistake: ${found[0]?.message ?? ''}`);
  }
  return program;
}

describe('constants sharing the code their calls reach', () => {
  it('are each computed again when a function they reach is edited', () => {
    const { runner, gave } = watchingRunner();
    const first = checked(runner, { text: lib(1) });
    expect(gave).toEqual([4n, 6n]);
    checked(runner, { text: lib(10) }, first);
    expect(gave).toEqual([4n, 6n, 22n, 24n]);
  });

  it('stand when a module they reach nothing of is edited, until one they reach is', () => {
    const { runner, gave } = watchingRunner();
    const first = checked(runner, { text: lib(1) });
    const second = checked(runner, { text: lib(1), beside: other(8) }, first);
    expect(gave).toEqual([4n, 6n]);
    // They stand on what the first snapshot's lowering read, which lowers nothing any more.
    checked(runner, { text: lib(10), beside: other(8) }, second);
    expect(gave).toEqual([4n, 6n, 22n, 24n]);
  });

  it('are computed again when a type their code holds is edited in another module', () => {
    const { runner, gave } = watchingRunner();
    const shapes = (more: string) => `struct Shape:\n  side: Int\n${more}`;
    const files = (more: string) => ({
      main: "from '/pkg/lib' import area\nconst a = area(1)\nconst b = area(2)\n",
      lib: "from '/pkg/shapes' import Shape\nfn area(n: Int) -> Int: Shape{side: n}.side * 2\n",
      shapes: shapes(more),
    });
    const first = stdProgramOf(files(''), undefined, ['main'], runner);
    diagnose(first);
    expect(gave).toEqual([2n, 4n]);
    // The second constant took `area` over, and stands on what lowering it read: the struct too.
    const edited = stdProgramOf(files('  label: String = ""\n'), first, ['main'], runner);
    checkerOf(edited, { previous: first });
    expect([...diagnose(edited).values()].flatMap(({ diagnostics }) => diagnostics)).toEqual([]);
    expect(gave).toEqual([2n, 4n, 2n, 4n]);
  });

  it('run none of a function holding a mistake, said once, and each of them once it is mended', () => {
    const { runner, gave } = watchingRunner();
    const mistaken =
      'fn helper(n: Int) -> Int: n + "a"\nfn through(n: Int) -> Int: helper(n) * 2\n';
    const first = stdProgramOf(
      { main, lib: mistaken, other: other(7) },
      undefined,
      ['main'],
      runner,
    );
    const found = [...diagnose(first).values()].flatMap(({ diagnostics }) => diagnostics);
    // Each constant is refused by the one judgement of `helper`, which reports its mistake where it is.
    expect(found.map(({ code }) => code)).toHaveLength(1);
    expect(gave).toEqual([]);
    checked(runner, { text: lib(1) }, first);
    expect(gave).toEqual([4n, 6n]);
  });

  it('keep code only as long as their snapshot', async () => {
    const { runner, slots } = watchingRunner();
    let first: Program | undefined = checked(runner, { text: lib(1) });
    // `helper` and `through`, kept once for both constants.
    expect(await slots(2)).toEqual({ watched: 2, held: 2 });
    let second: Program | undefined = checked(runner, { text: lib(10) }, first);
    // A checker holds the one before it, to take over from, until the next is made.
    const third = checked(runner, { text: lib(100) }, second);
    first = undefined;
    second = undefined;
    expect(await slots(4)).toEqual({ watched: 6, held: 4 });
    expect(third).toBeDefined();
  });
});
