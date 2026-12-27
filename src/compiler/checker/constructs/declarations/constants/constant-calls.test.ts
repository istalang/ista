/**
 * A top-level constant's value computes through the program's evaluator (§5.1), asked once for
 * the constant's whole initializer, its answer the constant's value everywhere a value is read;
 * literal syntax is read with no evaluator; a failure is reported at the value, and nothing more
 * where the failed constant is read. What a run reaches, read as lowering reaches it, is
 * constant-call-reaches.test.ts's, and values a real evaluator runs are conformance tests
 * (test/conformance/05-declarations/01-top-level-declarations/).
 */

import { describe, expect, it } from 'vitest';
import { outOfFuelMessage } from '../../../../../foundation/language/failure-messages.ts';
import { stdProgramOf } from '../../../../binder/bind.test-kit.ts';
import type { ConstantEvaluation } from '../../../surface/declared/constants/constant-evaluator.ts';
import { checkProgram } from '../../../wiring/program/program-checking.ts';
import { checkedWithEvaluator, intData, intForm } from './constant-calls.test-kit.ts';

/** What asking a checker for another evaluator than its own throws. */
const anotherEvaluator = /another constant evaluator/u;

/** An evaluator answering every value with `evaluation`. */
const answering = (evaluation: ConstantEvaluation) => () => evaluation;

describe('a constant computed by a run', () => {
  it('asks the evaluator once for each value that is no literal syntax', () => {
    const { codes, asked, constantValue } = checkedWithEvaluator(
      [
        'fn wrap<T>(item: T, times: Int = 2) -> Array<T>: [item]',
        'const xs = wrap(3)',
        'const literal = [3, 3]',
        'fn reads() -> Array<Int>: xs',
      ].join('\n'),
      answering({ form: { kind: 'array', elements: [intForm(3), intForm(3)] } }),
    );
    expect(codes).toEqual([]);
    expect(asked).toEqual(['xs']);
    const both = { kind: 'array', elements: [intData(3), intData(3)] };
    expect(constantValue('xs')).toEqual(both);
    expect(constantValue('literal')).toEqual(both);
  });

  it('calls a function declared beside it, generic, with no cycle', () => {
    const { codes, asked } = checkedWithEvaluator(
      ['const rules = rulesOf<Int>()', 'fn rulesOf<T>() -> Array<T>: []'].join('\n'),
      answering({ form: { kind: 'array', elements: [] } }),
    );
    expect(codes).toEqual([]);
    expect(asked).toEqual(['rules']);
  });
});

describe('a value not run', () => {
  it('calling a marked function is reported by the call rule alone', () => {
    const { codes, asked } = checkedWithEvaluator(
      ['live fn now() -> Int: 1', 'const x = now()'].join('\n'),
      answering({ form: intForm(1) }),
    );
    expect({ codes, asked }).toEqual({ codes: [5606], asked: [] });
  });

  it('giving live data is reported by the kind rules, whatever its run gives', () => {
    const { codes } = checkedWithEvaluator(
      ['fn noFutures() -> Array<Future<Int, Live>>: []', 'const x = noFutures()'].join('\n'),
      answering({ form: { kind: 'array', elements: [] } }),
    );
    expect(codes).toEqual([5609, 5616]);
  });

  it("asks a program's checker for another evaluator than it was made with, as a broken invariant", () => {
    const program = stdProgramOf({ 'main.ista': 'fn one() -> Int: 1\nconst x = one()' });
    const evaluatorOf = () => ({ evaluate: answering({ form: intForm(1) }) });
    checkProgram(program, { evaluatorOf });
    expect(() => checkProgram(program, { evaluatorOf })).not.toThrow();
    expect(() =>
      checkProgram(program, { evaluatorOf: () => ({ evaluate: answering({ form: intForm(2) }) }) }),
    ).toThrow(anotherEvaluator);
  });
});

describe("a run's failure", () => {
  it.each([
    [5970, { kind: 'panicked', message: 'not yet', trace: 'at f' }],
    [5971, { kind: 'refused', called: '/std/time.now', trace: '' }],
    [5972, { kind: 'outOfFuel', trace: '' }],
    [5973, { kind: 'unconvertible', what: 'a lambda its run made' }],
  ] as const)(
    'is reported at the value (%i), the constants reading it reporting nothing',
    (code, failure) => {
      // A run reading the failed constant reaches its mistake, as lowering finds.
      const { codes, constantValue } = checkedWithEvaluator(
        ['fn f() -> Int: 1', 'const x = f()', 'const y = [x]', 'fn g() -> Int: x'].join('\n'),
        (name) => (name === 'x' ? { failure } : { reachesMistake: true }),
      );
      expect(codes).toEqual([code]);
      expect([constantValue('x'), constantValue('y')]).toEqual([undefined, undefined]);
    },
  );

  it.each([
    [
      { kind: 'refused', called: '/std/random.uuid', trace: '' },
      "Computing this value can't call '/std/random.uuid': the build runs no function marked @NotCompileTime and no host's extern, so that every build computes the same value.",
    ],
    [
      { kind: 'outOfFuel', trace: 'at f (main.ista:1)' },
      `The build stopped computing this value: ${outOfFuelMessage}\nat f (main.ista:1)`,
    ],
  ] as const)('is said in the words a run says it in', (failure, message) => {
    const { messages } = checkedWithEvaluator(
      ['fn f() -> Int: 1', 'const x = f()'].join('\n'),
      answering({ failure }),
    );
    expect(messages).toEqual([message]);
  });

  it("names the panic's message and trace", () => {
    const { messages } = checkedWithEvaluator(
      ['fn f() -> Int: 1', 'const x = f()'].join('\n'),
      answering({ failure: { kind: 'panicked', message: 'not yet', trace: 'at f (main.ista:1)' } }),
    );
    expect(messages).toEqual([
      'The build panicked computing this value: not yet\nat f (main.ista:1)',
    ]);
  });
});
