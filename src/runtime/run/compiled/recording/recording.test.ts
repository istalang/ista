/**
 * What a recording build tells as it runs (docs/arch/runtime.md, "The record"): `main` and a saved
 * context, read in order.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../../test/main-programs.test-kit.ts';
import { emitProgram } from '../../../../codegen/emit.ts';
import { lines } from '../../../../compiler/parser/parse.test-kit.ts';
import { builtAs, recordingBuild } from '../../../../compiler/recording.test-kit.ts';
import { encodeDefinition } from '../../../../definition/definition.ts';
import { hearing } from '../../../observer/observer.test-kit.ts';
import type { RunObserver } from '../../../observer/observer.ts';
import type { RecordEvent } from '../../../observer/record.ts';
import { startToEnd, testRuntime } from '../../../runtime.test-kit.ts';
import { recordedProgram, runMain } from './recording.test-kit.ts';
import { shownLimits } from './shown.ts';

const summing = lines(
  'fn double(n: Int) -> Int:',
  '  n * 2',
  'live async fn main() -> Int:',
  '  let total = 0',
  '  let xs = [1, 2]',
  '  for x in xs:',
  '    total += double(x)',
  '  xs.push(total)',
  '  let text = "ab".repeat(2)',
  '  let doubled = xs.map(double)',
  '  total',
);

describe('a recording build of main', () => {
  it('has each log say where the record stood as it was written', async () => {
    const recorded = recordedProgram(
      lines(
        "from '/std/log' import * as log",
        'live async fn main() -> Int:',
        '  log.info("one")',
        '  let n = 1',
        '  log.info("two")',
        '  n',
      ),
    );
    const deployed = recorded.test.runtime.deploy(encodeDefinition(recorded.definition));
    const { logs } = await deployed.start('main', {});
    const events = recorded.events('main');
    const [mainFrame] = events.flatMap((event) => (event.kind === 'call' ? [event.frame] : []));
    /** How many of `main`'s lines had begun by a log. */
    const linesBegunBy = (message: string) => {
      const { by, recorded: stood } = logs.find((log) => log.message === message) ?? {};
      expect(by).toEqual({ kind: 'live', name: 'main' });
      return events
        .slice(0, stood)
        .filter((event) => event.kind === 'statement' && event.frame === mainFrame).length;
    };
    expect([linesBegunBy('one'), linesBegunBy('two')]).toEqual([1, 3]);
  });

  it('tells each statement with its line and what it changed, each call and its return', async () => {
    const recorded = recordedProgram(summing);
    await runMain(recorded);
    expect(recorded.printed('main')).toEqual([
      '> /pkg/main.main()',
      '  4| let total = 0',
      '    total = 0',
      '  5| let xs = [1, 2]',
      '    xs = [1, 2]',
      '  6| for x in xs:',
      '  > /std/prelude.iterate<Int>([1, 2])',
      '  < /std/prelude.iterate<Int> fn /std/prelude._cursor<Int>.next',
      '  6| for x in xs:',
      '  > /std/prelude.iterate<Int>.lambda(0)',
      '  < /std/prelude.iterate<Int>.lambda 1',
      '    x = 1',
      '  7| total += double(x)',
      '  > /pkg/main.double(1)',
      '      n = 1',
      '    2| n * 2',
      '  < /pkg/main.double 2',
      '    total = 2',
      '  6| for x in xs:',
      '  > /std/prelude.iterate<Int>.lambda(1)',
      '  < /std/prelude.iterate<Int>.lambda 2',
      '    x = 2',
      '  7| total += double(x)',
      '  > /pkg/main.double(2)',
      '      n = 2',
      '    2| n * 2',
      '  < /pkg/main.double 4',
      '    total = 6',
      '  6| for x in xs:',
      '  8| xs.push(total)',
      '  > /std/prelude.push<Int>([1, 2], 6)',
      '  < /std/prelude.push<Int> ()',
      '    xs = [1, 2, 6]',
      '  9| let text = "ab".repeat(2)',
      '  > /std/strings.repeat("ab", 2)',
      '  < /std/strings.repeat "abab"',
      '    text = "abab"',
      '  10| let doubled = xs.map(double)',
      '  > /std/prelude.map<Int, Int, Never>([1, 2, 6], fn /pkg/main.double)',
      '    > /pkg/main.double(1)',
      '        n = 1',
      '      2| n * 2',
      '    < /pkg/main.double 2',
      '    > /pkg/main.double(2)',
      '        n = 2',
      '      2| n * 2',
      '    < /pkg/main.double 4',
      '    > /pkg/main.double(6)',
      '        n = 6',
      '      2| n * 2',
      '    < /pkg/main.double 12',
      '  < /std/prelude.map<Int, Int, Never> [2, 4, 12]',
      '    doubled = [2, 4, 12]',
      '  11| total',
      '< /pkg/main.main 6',
    ]);
  });

  it("tells a call of the std's by its own statements, as any other file's", async () => {
    const recorded = recordedProgram(summing);
    await runMain(recorded);
    const { functions } = recorded.definition;
    const events = recorded.events('main');
    const called = new Map(
      events.flatMap((event) => (event.kind === 'call' ? [[event.frame, event.function]] : [])),
    );
    const told = new Set(
      events.flatMap((event) =>
        event.kind === 'statement' ? [functions[called.get(event.frame) ?? -1]?.name] : [],
      ),
    );
    expect([...told]).toEqual(
      expect.arrayContaining([
        '/pkg/main.main',
        '/pkg/main.double',
        '/std/prelude.map<Int, Int, Never>',
      ]),
    );
  });

  it('cuts a large value at a size, saying how large it is', async () => {
    const recorded = recordedProgram(
      lines(
        'live async fn main() -> Int:',
        '  let long = "abc".repeat(500)',
        '  let many = [0]',
        '  while many.length() < 1000:',
        '    many.push(7)',
        '  many.length()',
      ),
    );
    await runMain(recorded);
    const sets = recorded.own('main').flatMap((event) => (event.kind === 'set' ? [event] : []));
    const [long, many] = [sets.at(0)?.value, sets.at(-1)?.value];
    expect([long, many]).toMatchObject([
      { kind: 'text', length: 1500 },
      { kind: 'array', length: 1000 },
    ]);
    const { start } = long as { readonly start: string };
    const { items } = many as { readonly items: readonly unknown[] };
    expect([start.length, items.length]).toEqual([shownLimits.text, shownLimits.parts - 1]);
  });

  it('tells a future by what it is of, and an async call by its frame while it runs', async () => {
    const recorded = recordedProgram(
      lines(
        "from '/std/time' import * as time",
        'async fn later(n: Int) -> Int:',
        '  let timer = time.delay(2h)',
        '  n + 1',
        'live async fn main() -> Int:',
        '  await later(1)',
      ),
    );
    await runMain(recorded);
    expect(recorded.printed('main').filter((line) => line.includes('timer'))).toEqual([
      '    3| let timer = time.delay(2h)',
      '    < /std/time.delay<#/std/prelude.Live<>> future of timer',
      '      timer = future of timer',
    ]);
  });

  it('tells a variable a closure wrote, after the call that ran it', async () => {
    const recorded = recordedProgram(
      lines(
        'live async fn main() -> Int:',
        '  let n = 0',
        '  fn bump():',
        '    n += 5',
        '  const twice = bump',
        '  twice()',
        '  n',
      ),
    );
    await runMain(recorded);
    const printed = recorded.printed('main');
    expect(printed.slice(printed.indexOf('  6| twice()'))).toEqual([
      '  6| twice()',
      '  > /pkg/main.main.bump()',
      '      n = 0',
      '      bump = fn /pkg/main.main.bump',
      '    4| n += 5',
      '      n = 5',
      '  < /pkg/main.main.bump ()',
      '    n = 5',
      '  7| n',
      '< /pkg/main.main 5',
    ]);
  });

  it('runs with nobody listening as it does when listened to', async () => {
    const { definition } = recordedProgram(summing);
    const ended = await startToEnd(testRuntime(), encodeDefinition(definition));
    expect(ended).toEqual({ kind: 'finished', outcome: '6' });
  });
});

const recorderNamed = /\brec\b|recorder/u;

/** `main` calling `bump` twice in the context "c", which panics the second time. */
const counting = lines(
  runtimeImport,
  'ista const count = new Shared<Int>{value: 0}',
  'ista fn bump(by: Int) -> Int:',
  '  count->value += by',
  '  let now = count->value',
  '  if now > 100:',
  '    panic("too many")',
  '  now',
  'live async fn main() -> Int:',
  '  const rt = await runtime.Runtime.open(runtime.hostStore())',
  '  _ = await rt.call("c") bump(1)',
  '  _ = await rt.call("c") bump(200)',
  '  0',
);

/** The lines of a printed stream telling a statement, a variable, or a frame ending. */
function withoutCalls(printed: readonly string[]): string[] {
  return printed.filter((line) => !line.trimStart().startsWith('>'));
}

describe('a record a runtime keeps', () => {
  it('begins its streams afresh in each runtime, whatever function listens to it', async () => {
    const definition = recordingBuild(summing);
    const told: RecordEvent[][] = [];
    const listening: RunObserver['recording'] = () => {
      const events: RecordEvent[] = [];
      told.push(events);
      return (event) => events.push(event);
    };
    for (const _ of [1, 2]) {
      const { runtime } = testRuntime({ observer: hearing({ recording: listening }) });
      // biome-ignore lint/performance/noAwaitInLoops: one runtime's run after the other's.
      await runtime.deploy(encodeDefinition(definition)).start('main', {});
    }
    const [first, second] = told;
    expect(told).toHaveLength(2);
    expect(first?.[0]).toMatchObject({ kind: 'call', frame: 0 });
    expect(second).toEqual(first);
  });
});

describe('a recording build of a saved context', () => {
  const first = [
    '  11| _ = await rt.call("c") bump(1)',
    '      by = 1',
    '    4| count->value += by',
    '    < /pkg/main.count shared /std/prelude.Shared {0}',
    '    5| let now = count->value',
    '    < /pkg/main.count shared /std/prelude.Shared {1}',
    '      now = 1',
    '    6| if now > 100:',
    '    8| now',
    '  < /pkg/main.bump 1',
    '< /pkg/main.main.lambda 1',
  ];
  const failed = [
    '  12| _ = await rt.call("c") bump(200)',
    '      by = 200',
    '    4| count->value += by',
    '    < /pkg/main.count shared /std/prelude.Shared {1}',
    '    5| let now = count->value',
    '    < /pkg/main.count shared /std/prelude.Shared {201}',
    '      now = 201',
    '    6| if now > 100:',
    '    7| panic("too many")',
    '    x /std/prelude.panic',
    '  x /pkg/main.bump',
    'x /pkg/main.main.lambda',
  ];

  it('tells its own stream, apart from the run calling it, a panic leaving its frames unreturned', async () => {
    const recorded = recordedProgram(counting);
    await runMain(recorded);
    expect(withoutCalls(recorded.printed('c', 'durable'))).toEqual([...first, ...failed]);
    expect(recorded.printed('main').some((line) => line.includes('/pkg/main.bump'))).toBe(false);
  });

  it('tells once a stretch that failed and ran again from the last save', async () => {
    const recorded = recordedProgram(counting);
    await runMain(recorded);
    const saved = recorded.printed('c', 'durable').indexOf('< /pkg/main.main.lambda 1') + 1;
    await recorded.test.runtime.retry('c');
    expect(withoutCalls(recorded.printed('c', 'durable'))).toEqual([
      ...first,
      `restored, ${saved} kept`,
      ...failed,
    ]);
  });
});

/** `main` calling `slow` in the context "c", which waits, so commits, then panics. */
const waiting = lines(
  runtimeImport,
  "from '/std/time' import * as time",
  'ista async fn slow(by: Int) -> Int:',
  '  let before = by + 1',
  '  await time.delay(1s)',
  '  let after = before + 1',
  '  if after > 100:',
  '    panic("too many")',
  '  after',
  'live async fn main() -> Int:',
  '  const rt = await runtime.Runtime.open(runtime.hostStore())',
  '  _ = await rt.call("c") slow(200)',
  '  0',
);

describe('a call that waited, saved, failed and ran again', () => {
  it('goes on in its frame from the save, what failed after it told once', async () => {
    const recorded = recordedProgram(waiting);
    await runMain(recorded);
    const failed = recorded.printed('c', 'durable');
    const resumed = failed.indexOf('    6| let after = before + 1');
    await recorded.test.runtime.retry('c');
    const again = recorded.printed('c', 'durable');
    const restored = again.findIndex((line) => line.startsWith('restored'));
    // Saved as it waited: what the std ran as the wait was over is told again with the rest.
    expect(again[restored]).toBe(`restored, ${restored} kept`);
    expect(again.toSpliced(restored, 1)).toEqual(failed);
    expect(failed.slice(restored, resumed).filter((line) => !line.includes('/std/'))).toEqual([]);
    expect(failed.slice(resumed)).toEqual([
      '    6| let after = before + 1',
      '      after = 202',
      '    7| if after > 100:',
      '    8| panic("too many")',
      '    > /std/prelude.panic("too many")',
      '    x /std/prelude.panic',
      '  x /pkg/main.slow',
    ]);
  });
});

describe('a stack that runs out as a call is told', () => {
  /** Throws as the host does once its stack runs out, `deeper` frames further in. */
  function exhaust(deeper: number): never {
    if (deeper > 0) {
      return exhaust(deeper - 1);
    }
    throw new RangeError('Maximum call stack size exceeded');
  }

  it('is the panic of the call that nested too deep, traced to it', async () => {
    const definition = recordingBuild(
      lines('fn down(n: Int) -> Int: 1 + down(n + 1)', 'live async fn main() -> Int: down(0)'),
    );
    let calls = 0;
    const test = testRuntime({
      observer: hearing({
        recording: () => (event) => {
          calls += event.kind === 'call' ? 1 : 0;
          if (calls === 40 && event.kind === 'call') {
            // Deeper than a stack an error keeps: none of the program's frames is on it.
            exhaust(64);
          }
        },
      }),
    });
    const ended = await test.runtime.deploy(encodeDefinition(definition)).start('main', {});
    expect(ended.state).toMatchObject({
      kind: 'panicked',
      message: 'A call nests deeper than the runtime allows.',
    });
    // As far as the stack an error keeps goes: each a frame of the program's, the innermost first.
    const trace = ended.state.kind === 'panicked' ? ended.state.trace.split('\n') : [];
    expect(trace.length).toBeGreaterThan(0);
    expect(new Set(trace)).toEqual(new Set(['at /pkg/main.down (/pkg/main:1:29)']));
  });
});

describe('a build that does not record', () => {
  it('names no recorder in its code', () => {
    expect(emitProgram(builtAs(summing, {})).body).not.toMatch(recorderNamed);
  });
});
