/**
 * The calls code making a call makes (§8.2, proposal 8 Rule 3): a generic callee calls its
 * constraints' witnesses for its caller, a requirement the caller forwards from its own constraints
 * among them, and a requirement call calls the witnesses of its own type arguments' constraints.
 * That every call a corpus program writes is recorded is resolved-call.sweep.test.ts's.
 */

import { describe, expect, it } from 'vitest';
import { stdProgramOf } from '../../../binder/bind.test-kit.ts';
import { idOf } from '../../../program/program.test-kit.ts';
import { callMadeBy } from '../../check.test-kit.ts';
import { checkProgram } from '../../wiring/program/program-checking.ts';
import { callsMadeWith, functionCallsWithin } from './call-walks.ts';
import type { ResolvedCall } from './resolved-call.ts';

const witnessing = [
  'trait Named:',
  '  fn name(self: Self) -> Int',
  'struct Tag:',
  '  n: Int',
  'fn name(self: Tag) -> Int: self.n',
  'trait Loop:',
  '  fn step<U: Named>(self: Self, u: U) -> Int',
  'fn run<T: Loop>(t: T) -> Int: 1',
  'fn forwards<S: Loop>(s: S) -> Int: run(s)',
  'fn steps<S: Loop>(s: S) -> Int: s.step(Tag{n: 1})',
].join('\n');

/** Each call's kind and function's name. */
function named(calls: readonly ResolvedCall[]): readonly string[] {
  return calls.map((call) => `${call.kind} ${call.function.name.text}`);
}

describe('the calls made with a call', () => {
  const checker = checkProgram(stdProgramOf({ 'main.ista': witnessing }));

  it('come from a program checked with no error', () => {
    expect(checker.diagnosticsOf(idOf('main.ista'))).toEqual([]);
  });

  it('take in a requirement the caller passes as a witness from its own constraints', () => {
    expect(named(callsMadeWith(callMadeBy(checker, 'forwards')))).toEqual([
      'function run',
      'requirement step',
      'requirement name',
    ]);
  });

  it("take in the functions witnessing a requirement call's own type arguments", () => {
    const steps = callMadeBy(checker, 'steps');
    expect(named(callsMadeWith(steps))).toEqual(['requirement step', 'function name']);
    expect(named(functionCallsWithin(steps))).toEqual(['function name']);
  });
});
