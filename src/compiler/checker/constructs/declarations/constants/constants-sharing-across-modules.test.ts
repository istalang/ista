/**
 * Two modules' constants sharing the code their calls reach: one's program lowers a function, the
 * other's takes it over. What is shared holds nothing of the first (its place, its module), so the
 * second stands, checks and builds when the first is edited, gone, or calls nothing any more.
 */

import { expect, it } from 'vitest';
import { testSideRunner } from '../../../../../runtime/host/side-program.test-kit.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { checkerOf, compileProgram, diagnose } from '../../../../compile.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import type { Program } from '../../../../program/program.ts';

const both = "from '/pkg/a' import a\nfrom '/pkg/b' import b\nlive async fn main() -> Int: a + b\n";
const second = "from '/pkg/b' import b\nlive async fn main() -> Int: b\n";
const lib = 'fn helper(n: Int) -> Int: n + 1\nfn through(n: Int) -> Int: helper(n) * 2\n';
const calling = (name: string, given: number) =>
  `from '/pkg/lib' import through\nconst ${name} = through(${given})\n`;

/** One runner for every program: a checker takes over only from one whose constants ran alike. */
const runner = { run: testSideRunner.run };

/** The program of `files`, its checker taking over `previous`'s, as an editor's after an edit. */
function checked(files: Readonly<Record<string, string>>, previous?: Program): Program {
  const program = stdProgramOf(files, previous, ['main'], runner);
  checkerOf(program, { previous });
  return program;
}

/** What checking and building `program` report. */
const reported = (program: Program) => ({
  mistakes: [...diagnose(program).values()].flatMap(({ diagnostics }) =>
    diagnostics.map(({ message }) => message),
  ),
  built: compileProgram(program, idOf('main')).kind,
});

it.each([
  ['edited', { main: both, a: calling('a', 3), b: calling('b', 2), lib }],
  ['gone', { main: second, b: calling('b', 2), lib }],
  ['calling nothing', { main: both, a: 'const a = 5\n', b: calling('b', 2), lib }],
])('the second stands with the first %s', (_, files) => {
  const first = checked({ main: both, a: calling('a', 1), b: calling('b', 2), lib });
  expect(reported(first)).toEqual({ mistakes: [], built: 'compiled' });
  expect(reported(checked(files, first))).toEqual({ mistakes: [], built: 'compiled' });
});
