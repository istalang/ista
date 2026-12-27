/**
 * Values the build computes (§5.1) end to end over the real side runner, for what no conformance
 * marker can state: a run reaching a mistake or its own constant runs nothing, checking never
 * throws whatever a run reaches, and an edit elsewhere runs nothing again.
 */

import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { brokenText } from '../../../../../../test/broken.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import { checkerOf, diagnose } from '../../../../compile.ts';
import { programModule } from '../../../../program/modules.ts';
import { idOf } from '../../../../program/program.test-kit.ts';
import { topLevelConstant } from '../../../../syntax/statements/top-level-constants.ts';
import {
  checkedAcross,
  countingRunner,
} from '../../../rules/computed-values/computed-values.test-kit.ts';
import { dataOf } from '../../../surface/declared/constants/constant-data.ts';

/** Every diagnostic `program`'s modules report. */
function notes(program: Parameters<typeof diagnose>[0]) {
  return [...diagnose(program).values()].flatMap(({ diagnostics }) => diagnostics);
}

/** The codes every module of `files` reports, its constants' calls run. */
function codesAcross(files: Record<string, string>): readonly number[] {
  return checkedAcross(files).codes;
}

const apply = 'fn apply(f: fn() -> Int) -> Int: f()';
const bad = 'fn bad() -> Int: nope()';

/** A function with a mistake reaches the call as a value, never written in the callee's code. */
const mistypedValues: Record<string, Record<string, string>> = {
  'an argument naming it': { main: `${apply}\n${bad}\nconst x = apply(bad)\n` },
  "an argument from another module whose text doesn't parse": {
    main: `from './lib' import bad\n${apply}\nconst x = apply(bad)\n`,
    lib: 'fn bad() -> Int: 1 +\n',
  },
  'an argument from another module whose names hold an error': {
    main: `from './lib' import bad\n${apply}\nconst x = apply(bad)\n`,
    lib: [
      'enum E { A(n: Int) }',
      'const n = 1',
      'fn bad() -> Int:',
      '  match E.A(2):',
      '    case A(n): n',
      '',
    ].join('\n'),
  },
  'an argument from another module': {
    main: `from './lib' import bad\n${apply}\nconst x = apply(bad)\n`,
    lib: `${bad}\n`,
  },
  'a field of an argument constant': {
    main: `struct R { run: fn() -> Int }\n${bad}\nfn call(r: R) -> Int: r.run()\nconst r = R{run: bad}\nconst x = call(r)\n`,
  },
  'a `break` outside a loop': {
    main: `${apply}\nfn bad() -> Int:\n  break\n  1\nconst x = apply(bad)\n`,
  },
  'a mistyped constant in its body': {
    main: `${apply}\nfn bad() -> Int:\n  const s: String = 1\n  s.length()\nconst x = apply(bad)\n`,
  },
  'a tuple pattern over no tuple': {
    main: `${apply}\nfn bad() -> Int:\n  const (a, b) = 1\n  a\nconst x = apply(bad)\n`,
  },
  'a spread of no array': {
    main: `${apply}\nfn bad() -> Int:\n  const a = [...1]\n  a[0]\nconst x = apply(bad)\n`,
  },
  'a constant it reads': {
    main: `${apply}\nconst g: Int = "s"\nfn bad() -> Int: g\nconst x = apply(bad)\n`,
  },
  "an argument's `any` value": {
    main: [
      'struct S { a: Int }',
      'fn toString(self: S) -> String: nope()',
      'fn held() -> any(Stringable): S{a: 1}',
      'fn show(v: any(Stringable)) -> String: String(v)',
      'const a = held()',
      'const x = show(a)',
    ].join('\n'),
  },
};

/** A type declared with a mistake in another module, laid out by lowering the call. */
const mistypedTypes: Record<string, Record<string, string>> = {
  "a struct the callee's signature reads": {
    main: "from './lib' import Q\nfn size(q: Q?) -> Int: 1\nconst y = size(none)\n",
    lib: 'struct Q { a: Int, b: Nope }\n',
  },
  'an enum only its result reads': {
    main: "from './lib' import E\nfn made() -> E?: none\nconst y = made()\n",
    lib: 'enum E { A(b: Nope) }\n',
  },
};

const ap = 'fn ap(f: fn(Int) -> Int) -> Int: f(1)';

/** Two constants of one name (4005), whose calls or the lambdas they hold each reach lowering. */
const declaredTwice: Record<string, { main: string; lib?: string; runs: number }> = {
  'each a call given a lambda': {
    runs: 1,
    main: `${ap}\nconst held = ap(fn(n: Int) -> Int: n)\nconst held = ap(fn(n: Int) -> Int: n)\n`,
  },
  'by a tuple pattern': {
    runs: 1,
    main: `${ap}\nconst (a, b) = (ap(fn(n: Int) -> Int: n), 2)\nconst (a, c) = (ap(fn(n: Int) -> Int: n), 2)\n`,
  },
  // The module's first declaration is a value of its own, run beside the first call.
  'in a module the calls get their lambdas from': {
    runs: 2,
    main: `from './lib' import f, g\n${ap}\nconst x = ap(f)\nconst y = ap(g)\n`,
    lib: 'const (a, f) = (1, fn(n: Int) -> Int: n)\nconst (a, g) = (2, fn(n: Int) -> Int: n)\n',
  },
};

/** An annotation on code the run reaches, reading the constant the run computes. */
const annotationsReadingBack: Record<string, string> = {
  'on the callee': [
    'struct Tag { v: Int }',
    '@Tag{v: c}',
    'fn made() -> Int: 1',
    'const c = made()',
  ].join('\n'),
  'on a function the callee calls': [
    'struct Tag { v: Int }',
    '@Tag{v: c}',
    'fn helper() -> Int: 1',
    'fn made() -> Int: helper()',
    'const c = made()',
  ].join('\n'),
};

describe("a constant's call", () => {
  it.each([
    ['directly', ['fn f() -> Int: x', 'const x: Int = f()'], [5027]],
    [
      'through a function it calls',
      ['fn h() -> Int: x', 'fn f() -> Int: h()', 'const x: Int = f()'],
      [5027],
    ],
    // The lambda is a constant's value, run as any is, so its constant is on the cycle too.
    [
      "through a constant's lambda",
      ['const g = fn() -> Int: x', 'fn f() -> Int: g()', 'const x: Int = f()'],
      [5027, 5027],
    ],
  ])('reaching its own constant %s is a cycle (5027), and runs nothing', (_, lines, codes) => {
    expect(checkedAcross({ main: lines.join('\n') })).toEqual({ codes, runs: 0 });
  });

  it.each([
    ['in a body', ['fn f() -> Int: "no"'], 5001, 0],
    ['in a callee', ['fn g() -> Int: "no"', 'fn f() -> Int: g()'], 5001, 0],
    [
      "of its module's names",
      [
        'enum E { A(n: Int) }',
        'const n = 1',
        'fn f() -> Int:',
        '  match E.A(2):',
        '    case A(n): n',
      ],
      4025,
      // `n`, a constant of the callee's module, is a value of its own.
      1,
    ],
  ])('reaching an error %s reports only the error, and runs nothing', (_, callee, code, others) => {
    const main = [...callee, 'const x = f()', 'const y = x'].join('\n');
    expect(checkedAcross({ main })).toEqual({ codes: [code], runs: others });
  });

  it.each(Object.entries(mistypedValues))(
    'reports only the mistake of a function it gets through %s',
    (_, files) => {
      // 4000: an undeclared name. The constant calling into it reports nothing more.
      expect(codesAcross(files)).toEqual([expect.any(Number)]);
    },
  );

  it.each(Object.entries(mistypedTypes))(
    'reports only the mistake of %s, declared in another module',
    (_, files) => {
      expect(codesAcross(files)).toEqual([4000]);
    },
  );

  // A run needs the code of what it reaches, never its annotations: a mistaken one nothing reads
  // is reported once, where it is, and both constants compute.
  it.each([
    ['the function called', ['@BlocksRelease', 'fn f() -> Int: 1']],
    ['a function it calls', ['@BlocksRelease', 'fn g() -> Int: 1', 'fn f() -> Int: g()']],
  ])('reaching a misplaced annotation on %s reports it alone, and runs', (_, callee) => {
    const main = [...callee, 'const x = f()', 'const y = x'].join('\n');
    expect(checkedAcross({ main })).toEqual({ codes: [5958], runs: 2 });
  });

  it.each(Object.entries(declaredTwice))(
    'reports only the duplicate (4005) of a constant declared twice, %s, and runs the first alone',
    (_, { runs, ...files }) => {
      expect(checkedAcross(files)).toEqual({ codes: [4005], runs });
    },
  );

  // The annotation reads the constant, and nothing computing the constant reads the annotation.
  it.each(Object.entries(annotationsReadingBack))(
    'is no cycle where an annotation %s reads it',
    (_, main) => {
      expect(checkedAcross({ main })).toEqual({ codes: [], runs: 2 });
    },
  );

  it('reports only the failure of a constant a function it gets reads', () => {
    const main = `${apply}\nfn boom() -> Int: panic("x")\nconst g = boom()\nfn read() -> Int: g\nconst x = apply(read)\n`;
    // 5970: the panic, at `boom()`.
    expect(codesAcross({ main })).toEqual([5970]);
  });

  it('runs nothing again after an edit leaving what it runs as it was', () => {
    const { runner: counting, runs } = countingRunner();
    const main = 'fn made() -> Int: 1\nconst c = made()\n';
    const before = stdProgramOf({ main }, undefined, ['main'], counting);
    diagnose(before);
    expect(runs()).toBe(1);
    const appended = { main: `${main}fn unrelated() -> Int: 2\n` };
    const after = stdProgramOf(appended, before, ['main'], counting);
    // As an editor checks an edit: after the snapshot before it, whose runs it takes over.
    checkerOf(after, { previous: before });
    diagnose(after);
    expect(runs()).toBe(1);
  });

  // A run's key holds no location of its code, unless the run printed a trace, which names them.
  it.each([
    { edit: 'a line above it growing longer', above: 'fn other() -> Int: 10\n' },
    { edit: 'lines added above it', above: '\n\nfn other() -> Int: 9\n' },
    { edit: 'the line above it removed', above: '' },
  ])('runs nothing again over an edit of $edit', ({ above }) => {
    const { runner: counting, runs } = countingRunner();
    const constant = 'fn made() -> Int: 1\nconst c = made()\n';
    const before = stdProgramOf(
      { main: `fn other() -> Int: 9\n${constant}` },
      undefined,
      ['main'],
      counting,
    );
    diagnose(before);
    expect(runs()).toBe(1);
    const after = stdProgramOf({ main: `${above}${constant}` }, before, ['main'], counting);
    checkerOf(after, { previous: before });
    expect(notes(after)).toEqual([]);
    expect(runs()).toBe(1);
  });

  it('runs nothing again over a line added above the code it calls in another module', () => {
    const { runner: counting, runs } = countingRunner();
    const main = "from './lib' import made\nconst c = made()\n";
    const lib = 'fn made() -> Int: 1\n';
    const before = stdProgramOf({ main, lib }, undefined, ['main'], counting);
    diagnose(before);
    const after = stdProgramOf({ main, lib: `\n${lib}` }, before, ['main'], counting);
    checkerOf(after, { previous: before });
    expect(notes(after)).toEqual([]);
    expect(runs()).toBe(1);
  });

  /** `text` checked below a line, then below two as an editor checks the edit: both programs. */
  const movedDown = (text: string) => {
    const { runner: counting, runs } = countingRunner();
    const before = stdProgramOf({ main: `\n${text}` }, undefined, ['main'], counting);
    const first = notes(before);
    const after = stdProgramOf({ main: `\n\n${text}` }, before, ['main'], counting);
    checkerOf(after, { previous: before });
    return { before, first, after, second: notes(after), runs };
  };

  /** The value of `program`'s constant `c`, as text. */
  const valueOfC = (program: Parameters<typeof diagnose>[0]): string => {
    const declared = topLevelConstant(programModule(program, idOf('main')).tree, 'c');
    const checker = checkerOf(program);
    const form = declared && checker.constantNamed(idOf('main'), declared.name)?.form;
    return JSON.stringify(form && dataOf(form, checker));
  };

  // What a run says by position is right after the move: the trace names the lines as they are.
  it("gives a panic's trace as its lines are after a line is added above it", () => {
    const { first, second } = movedDown('fn made() -> Int: panic("no")\nconst c = made()\n');
    expect(first.map(({ message }) => message).join()).toContain('main:2:19');
    expect(second.map(({ message }) => message).join()).toContain('main:3:19');
    expect(second.map(({ span }) => span.start)).toEqual(first.map(({ span }) => span.start + 1));
  });

  it("gives an `Error`'s own trace as its lines are after a line is added above it", () => {
    const made = 'fn made() -> String: Error{message: "m", code: "c"}.trace';
    const { before, after, runs } = movedDown(`${made}\nconst c = made()\n`);
    expect(valueOfC(before)).toContain('main:2:');
    expect(valueOfC(after)).toContain('main:3:');
    expect(runs()).toBe(2);
  });

  it('keeps a run that printed a trace while its lines stay', () => {
    const { runner: counting, runs } = countingRunner();
    const main = 'fn made() -> String: Error{message: "m", code: "c"}.trace\nconst c = made()\n';
    const before = stdProgramOf({ main }, undefined, ['main'], counting);
    diagnose(before);
    const after = stdProgramOf(
      { main: `${main}fn other() -> Int: 2\n` },
      before,
      ['main'],
      counting,
    );
    checkerOf(after, { previous: before });
    diagnose(after);
    expect(runs()).toBe(1);
  });

  it('never throws, however a module holding constant calls and what they reach is broken', () => {
    const folder = 'test/conformance/05-declarations/01-top-level-declarations';
    const texts = ['called-constants.test.ista', 'called-constant-functions.test.ista'].map(
      (name) => readFileSync(`${folder}/${name}`, 'utf8'),
    );
    const lib = `${apply}\nstruct Q { a: Int }\nfn sized(q: Q?) -> Int: 1\n`;
    const caller =
      "from './lib' import apply, Q, sized\nfn one() -> Int: 1\nconst x = apply(one)\nconst y = sized(none)\n";
    fc.assert(
      fc.property(brokenText([...texts, caller]), brokenText([lib]), (main, broken) => {
        expect(() => codesAcross({ main, lib: broken })).not.toThrow();
      }),
      { numRuns: 40 },
    );
  });
});
