/**
 * A constant whose code an edit only moves, a line added above it in its module or one it reads,
 * runs nothing again (the build keys a run by its code, holding no position of the file). Each case
 * is a construct whose lowered code could carry where it stands.
 */

import { describe, expect, it } from 'vitest';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../../compile.ts';
import { countingRunner } from '../../../rules/computed-values/computed-values.test-kit.ts';

type Files = Record<string, string>;

/** The runs of `files`, then those after every module has lines added above it. */
function runsOverMove(files: Files) {
  const { runner, runs } = countingRunner();
  const before = stdProgramOf(files, undefined, ['main'], runner);
  const reported = (program: typeof before) =>
    [...diagnose(program).values()].flatMap(({ diagnostics }) => diagnostics);
  const found = reported(before);
  const first = runs();
  const moved = Object.fromEntries(
    Object.entries(files).map(([name, text]) => [
      name,
      // An import stays first.
      text.startsWith('from ') ? text.replace('\n', '\n\n\n') : `\n\n${text}`,
    ]),
  );
  const after = stdProgramOf(moved, before, ['main'], runner);
  checkerOf(after, { previous: before });
  return { found: [...found, ...reported(after)], again: runs() - first };
}

const apply = 'fn apply(f: fn(Int) -> Int) -> Int: f(1)\n';

describe('a constant whose code an edit only moves', () => {
  it.each<[string, Files]>([
    ['a plain expression', { main: 'const c = 1 + 2\n' }],
    ['a generic call', { main: 'fn same<T>(v: T) -> T: v\nconst c = same(1)\n' }],
    ['a lambda written in the constant', { main: `${apply}const c = apply(fn(n): n + 1)\n` }],
    [
      'a lambda in the function it calls',
      { main: `${apply}fn made() -> Int: apply(fn(n): n + 1)\nconst c = made()\n` },
    ],
    [
      'a lambda in a function of another module',
      {
        main: "from './lib' import made\nconst c = made()\n",
        lib: `${apply}fn made() -> Int: apply(fn(n): n + 1)\n`,
      },
    ],
    [
      'a local function',
      { main: 'fn made() -> Int:\n  fn one() -> Int: 1\n  one()\nconst c = made()\n' },
    ],
    [
      "a lambda in a struct's field default",
      {
        main: `${apply}struct S { a: Int = apply(fn(n): n) }\nfn made() -> Int: S{}.a\nconst c = made()\n`,
      },
    ],
    [
      'a lambda in a parameter default',
      { main: `${apply}fn made(a: Int = apply(fn(n): n)) -> Int: a\nconst c = made()\n` },
    ],
    [
      'a lambda in an annotation that is read, in a field loop',
      {
        main:
          'struct Hook { run: fn() -> Int }\nstruct S { @Hook{fn(): 3} a: Int }\n' +
          'fn made() -> Int:\n  let n = 0\n  for K in keyof(S):\n' +
          '    const h = annotation<Hook, S, K>()\n    if h != none: n += h.run()\n  n\n' +
          'const c = made()\n',
      },
    ],
    [
      'a field loop',
      {
        main:
          'struct S { a: Int, b: Int }\nfn made() -> Int:\n  let n = 0\n  const s = S{a: 1, b: 2}\n' +
          '  for K in keyof(S): n += s[K]\n  n\nconst c = made()\n',
      },
    ],
    [
      'an annotation read in a field loop',
      {
        main:
          'struct Tag { n: Int }\nstruct S { @Tag{3} a: Int }\n' +
          'fn made() -> Int:\n  let n = 0\n  for K in keyof(S):\n' +
          '    const h = annotation<Tag, S, K>()\n    if h != none: n += h.n\n  n\n' +
          'const c = made()\n',
      },
    ],
  ])('runs nothing again: %s', (_, files) => {
    const { found, again } = runsOverMove(files);
    expect(found).toEqual([]);
    expect(again).toBe(0);
  });
});
