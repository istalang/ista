/**
 * How a start ends (definition/run/live-ends.ts), as the side programs' runner gives it
 * (host/side-program.ts): its value, or its failure typed, each start ending on its own.
 */

import { describe, expect, it } from 'vitest';
import { encodedLines } from '../../compiler/compile.test-kit.ts';
import type { LiveEnd } from '../../definition/run/live-ends.ts';
import { keyedTablesOf } from '../../definition/run/program-identity.ts';
import { stdNatives } from '../../stdlib/natives.ts';
import { ManualClock } from '../clock.ts';
import { startLive } from '../program.ts';
import { compiledInProcess } from '../run/compiled/in-process.ts';
import { testSeed } from '../runtime.test-kit.ts';
import { sideProgramRunner } from './side-program.ts';

/** How `main` of the program `body` makes ends, each step given `fuel` when given. */
async function mainEnded(body: readonly string[], fuel?: number): Promise<LiveEnd> {
  const program = encodedLines(...body);
  const { end } = await startLive(
    keyedTablesOf(program),
    { natives: stdNatives, clock: new ManualClock(), seed: testSeed },
    fuel === undefined ? {} : { budget: { fuel } },
    { code: compiledInProcess(program.definition) },
  );
  return end;
}

describe('a start ends', () => {
  it('finished, with the value its function returned beside its JSON', async () => {
    const end = await mainEnded(['live async fn main() -> Int: 6 * 7']);
    expect(end).toMatchObject({ kind: 'finished', value: 42n, encoded: { text: '42' } });
  });

  it('failed by a panic, with its message', async () => {
    const end = await mainEnded(['live async fn main() -> Int: panic("no")']);
    expect(end).toMatchObject({ kind: 'failed', failure: { kind: 'panicked', message: 'no' } });
  });

  it('failed out of fuel, told apart from a panic by its kind, not its message', async () => {
    const end = await mainEnded(
      ['fn spun(n: Int) -> Int: spun(n + 1)', 'live async fn main() -> Int: spun(0)'],
      1000,
    );
    expect(end).toMatchObject({ kind: 'failed', failure: { kind: 'outOfFuel' } });
  });
});

describe("the side programs' runner", () => {
  it('ends each start on its own, in the order of its keys', () => {
    const program = encodedLines(
      'fn answer() -> Int: 6 * 7',
      'fn refused() -> Int: panic("no")',
      'live async fn main(): ()',
    );
    const keyOf = (name: string) =>
      keyedTablesOf(program).tables.starts.find(({ key }) => key.endsWith(`.${name}()`))?.key ?? '';
    const ends = sideProgramRunner(stdNatives).run({
      definition: program.definition,
      keys: [keyOf('answer'), keyOf('refused'), keyOf('answer')],
    });
    expect(ends).toMatchObject([
      { end: { kind: 'finished', value: 42n }, traced: false },
      { end: { kind: 'failed', failure: { kind: 'panicked', message: 'no' } }, traced: true },
      { end: { kind: 'finished', value: 42n }, traced: false },
    ]);
  });

  // An `Error`'s trace fills itself in, so making one prints a trace; a failure's is printed too.
  it.each([
    ['a value', 'fn read() -> Int: 6 * 7', false],
    ['an `Error` it made', 'fn read() -> String: Error{message: "m", code: "c"}.message', true],
    [
      'an `Error` given its trace',
      'fn read() -> String: Error{message: "m", code: "c", trace: ""}.message',
      false,
    ],
    ['its panic', 'fn read() -> Int: panic("no")', true],
  ])('says whether a run printed a trace: %s', (_, read, traced) => {
    const program = encodedLines(read, 'live async fn main(): ()');
    const key =
      keyedTablesOf(program).tables.starts.find((each) => each.key.endsWith('.read()'))?.key ?? '';
    const [ran] = sideProgramRunner(stdNatives).run({
      definition: program.definition,
      keys: [key],
    });
    expect(ran?.traced).toBe(traced);
  });
});

describe('a side run refuses', () => {
  /** How the side start of `name` in the program `body` ends. */
  const sideEnded = (body: readonly string[], name: string, fuel?: number): LiveEnd => {
    const program = encodedLines(...body, 'live async fn main(): ()');
    const key =
      keyedTablesOf(program).tables.starts.find((each) => each.key.endsWith(`.${name}()`))?.key ??
      '';
    const runner = sideProgramRunner(stdNatives, fuel === undefined ? {} : { fuel });
    const [ran] = runner.run({ definition: program.definition, keys: [key] });
    return ran?.end ?? { kind: 'unsettled' };
  };

  it.each([
    ['/std/time.now', ["from '/std/time' import * as time", 'fn read() -> Int: time.now().value']],
    [
      '/std/random.integer',
      ["from '/std/random' import * as random", 'fn read() -> Int: random.integer(0..10)'],
    ],
    [
      '/std/log.write',
      ["from '/std/log' import * as log", 'fn read() -> Int:', '  log.info("hi")', '  1'],
    ],
    [
      '/std/runtime.id',
      ["from '/std/runtime' import id", 'fn read() -> Int: if id() == "": 0 else: 1'],
    ],
    ['/pkg/main.ask', ['extern fn ask() -> Int', 'fn read() -> Int: ask()']],
    [
      '/pkg/main.perRun',
      ['@NotCompileTime', 'fn perRun() -> Int: 1', 'fn read() -> Int: perRun()'],
    ],
  ])('a call of %s, as its own failure where it is made', (called, body) => {
    expect(sideEnded(body, 'read')).toMatchObject({
      kind: 'failed',
      failure: { kind: 'refused', called },
    });
  });

  it('nothing else: zone data reads', () => {
    const body = [
      "from '/std/time' import Zone",
      'fn read() -> String: String(Zone.parse("Europe/Berlin")!)',
    ];
    expect(sideEnded(body, 'read')).toMatchObject({
      kind: 'finished',
    });
  });

  it('a call that never ends, out of fuel', () => {
    const body = ['fn spun(n: Int) -> Int: spun(n + 1)', 'fn read() -> Int: spun(0)'];
    expect(sideEnded(body, 'read', 1000)).toMatchObject({
      kind: 'failed',
      failure: { kind: 'outOfFuel' },
    });
  });
});
