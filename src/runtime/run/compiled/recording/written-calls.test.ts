/**
 * Where a call was written, as a recording build says it: the recorder tells a call its caller's
 * code wrote with the instruction that wrote it, a step of the record to stand on, and a build
 * that does not record says nothing of it.
 */

import { describe, expect, it } from 'vitest';
import { lines } from '../../../../compiler/parser/parse.test-kit.ts';
import { builtAs, recordingBuild } from '../../../../compiler/recording.test-kit.ts';
import type { Definition } from '../../../../definition/tables/index.ts';
import { recordedProgram, runMain } from './recording.test-kit.ts';

const looping = lines(
  'fn double(n: Int) -> Int:',
  '  n * 2',
  'live async fn main() -> Int:',
  '  let total = 0',
  '  for x in [1, 2]:',
  '    total += double(x)',
  '  const doubled = [1, 2, 6].map(double)',
  '  total + doubled.length()',
);

/** A chain: `filter` begins 25 past where the call it ends begins. */
const chained = lines(
  'fn main() -> Int:',
  '  const xs = [1, 2, 3].map { it + 1 }.filter { it > 2 }',
  '  xs.length()',
);

/** Each instruction calling a function, of every function of `definition`. */
const callsOf = ({ functions }: Definition) =>
  functions
    .flatMap((entry) => (entry.kind === 'code' ? entry.instructions : []))
    .filter(({ kind }) => kind === 'call');

describe('a recording build', () => {
  it("tells a call its caller's code wrote with where it was written, and no other", async () => {
    const recorded = recordedProgram(looping);
    await runMain(recorded);
    const { functions } = recorded.definition;
    const calls = recorded
      .events('main')
      .flatMap((event) => (event.kind === 'call' ? [event] : []))
      .map((call) => ({ ...call, name: functions[call.function]?.name }));
    const callers = new Map(calls.map(({ frame, function: called }) => [frame, functions[called]]));
    // Where a call says one, a written call of its caller's code is there.
    const writtenThere = calls
      .filter(({ at }) => at !== undefined)
      .map(({ at, parent }) => {
        const caller = callers.get(parent ?? -1);
        return caller?.kind === 'code' ? caller.instructions[at ?? -1] : undefined;
      });
    expect(writtenThere.length).toBeGreaterThan(0);
    expect(writtenThere.filter((there) => !(there?.kind === 'call' && there.written))).toEqual([]);
    const saysWhere = (name: string) =>
      calls.filter((call) => call.name === name).map(({ at }) => at !== undefined);
    // `double(x)` as the loop wrote it, twice; then thrice as `map`'s own code wrote its call.
    expect(saysWhere('/pkg/main.double')).toEqual([true, true, true, true, true]);
    // What the host began, nobody's code wrote.
    expect(saysWhere('/pkg/main.main')).toEqual([false]);
  });

  it('says how far past its start the words of a call of a chain begin', () => {
    expect(callsOf(recordingBuild(chained))).toContainEqual(
      expect.objectContaining({ kind: 'call', wordsFrom: 25 }),
    );
  });
});

describe('a build that does not record', () => {
  it('says of no call that it was written, nor where its own words begin', () => {
    const calls = callsOf(builtAs(chained, {}));
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.filter((call) => 'written' in call || 'wordsFrom' in call)).toEqual([]);
  });
});
