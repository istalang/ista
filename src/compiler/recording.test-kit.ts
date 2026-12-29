/**
 * A program compiled as a recording build (docs/arch/definition.md, "Recording"), for the tests of
 * every phase the option reaches: one compile of a text per test file, whichever asks.
 */

import type { CodeFunction } from '../definition/tables/functions.ts';
import type { Definition } from '../definition/tables/index.ts';
import { memo } from '../foundation/structures/memo/index.ts';
import { unreachable } from '../foundation/structures/unreachable.ts';
import { checkedFiles } from './compile.test-kit.ts';
import { type BuildRequest, compileProgram } from './compile.ts';
import { type Files, idOf } from './program/program.test-kit.ts';

const builds = new Map<string, Definition>();

/** The Definition of the program `main`, `others` beside it, built as `build` asks; throws when refused. */
export function builtAs(main: string, build: BuildRequest, others: Files = {}): Definition {
  return memo(builds, JSON.stringify([main, others, build]), () => {
    const { program } = checkedFiles({ main, ...others });
    const compiled = compileProgram(program, idOf('main'), build);
    return compiled.kind === 'compiled'
      ? compiled.definition
      : unreachable(`The program is ${compiled.kind}.`);
  });
}

/** The recording build of the program `main`, `others` beside it. */
export function recordingBuild(main: string, others: Files = {}): Definition {
  return builtAs(main, { recording: true }, others);
}

/** The code entry of `definition` named `name`, as its module qualifies it. */
export function entryNamed(definition: Definition, name: string): CodeFunction {
  const found = definition.functions.find((entry) => entry.name === name);
  return found?.kind === 'code' ? found : unreachable(`No code entry is named ${name}.`);
}

/** The text each `statement` of `entry` begins at, cut at its line's end, in the order they stand. */
export function statementsOf(entry: CodeFunction, source: string): string[] {
  return entry.instructions.flatMap(({ kind }, at) => {
    const start = entry.spans[at]?.start ?? 0;
    return kind === 'statement' ? [(source.slice(start).split('\n')[0] ?? '').trim()] : [];
  });
}
