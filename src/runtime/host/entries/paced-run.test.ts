/**
 * A paced run (paced-run.ts): its host admits each answer and each run's timers in the order it
 * chooses, its starts share one world, and each ends by itself.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { encodedLines } from '../../../compiler/compile.test-kit.ts';
import type { LiveEnd } from '../../../definition/run/live-ends.ts';
import { keyedTablesOf } from '../../../definition/run/program-identity.ts';
import { stdNatives } from '../../../stdlib/natives.ts';
import { ManualClock } from '../../clock.ts';
import { paceLive } from '../../program.ts';
import { compiledInProcess } from '../../run/compiled/in-process.ts';
import { testSeed } from '../../runtime.test-kit.ts';
import type { HostCall, HostExterns, HostResolver } from '../boundary/host-natives.ts';
import { type Admit, byClockAndHost } from '../driving/world-driving.ts';

const program = encodedLines(
  runtimeImport,
  "from '/std/time' import * as time",
  'extern fn note(text: String) -> Int',
  'extern live async fn ask(who: String) -> String',
  'live async fn asking(who: String):',
  '  _ = note(await ask(who))',
  'live async fn timed():',
  '  await time.delay(5s)',
  '  _ = note("timer")',
  'live async fn main():',
  '  const a = asking("a")',
  '  const b = asking("b")',
  '  const t = timed()',
  '  await a',
  '  await b',
  '  await t',
  'ista async fn work() -> String:',
  '  _ = note("worked")',
  '  await time.delay(1s)',
  '  "done"',
  'live async fn first() -> String: await runtime.once("k") work()',
  'live async fn second() -> String: await runtime.once("k") work()',
  'live async fn failing():',
  '  await time.delay(1s)',
  '  panic("no")',
);

/** A paced run of the program, with the notes its code made, the answers it awaits and its ends. */
function paced() {
  const notes: string[] = [];
  const asked = new Map<string, HostResolver>();
  const ends = new Map<string, LiveEnd['kind']>();
  const clock = new ManualClock();
  const externs: HostExterns = {
    '/pkg/main.note(String)': (text: string) => {
      notes.push(text);
      return 0n;
    },
    '/pkg/main.ask(String)': (who: string, call: HostCall) => {
      asked.set(who, call.resolver());
    },
  };
  const run = paceLive(
    keyedTablesOf(program),
    { natives: stdNatives, clock, seed: testSeed, externs },
    { code: compiledInProcess(program.definition) },
    { ended: (start, end) => ends.set(start, end.kind), logged: () => undefined },
  );
  return { run, notes, asked, ends, clock };
}

/** An admission letting in one of `steps` at a time, in order, and stopping after the last. */
function inOrder(steps: readonly (() => void)[]): Admit {
  const left = [...steps];
  return () => {
    const step = left.shift();
    step?.();
    return Promise.resolve(step === undefined ? 'idle' : undefined);
  };
}

describe('a paced run', () => {
  it('lets in two held answers and a timer in the order its host admits them', async () => {
    const { run, notes, asked, ends } = paced();
    run.start('main');
    const fireNext = () => {
      const [next] = run.timers();
      expect(next).toEqual({ instance: 'main', live: true, at: 5000n });
      run.fire(next ?? { instance: 'main', live: true, at: 0n });
    };
    const driven = await run.drive(
      inOrder([() => asked.get('b')?.resolve('B'), fireNext, () => asked.get('a')?.resolve('A')]),
    );
    expect(notes).toEqual(['B', 'timer', 'A']);
    expect([driven, ends.get('main'), run.running]).toEqual(['idle', 'finished', []]);
  });

  it('holds everything while its host admits nothing', async () => {
    const { run, notes, ends } = paced();
    run.start('main');
    expect(await run.drive(inOrder([]))).toBe('idle');
    expect([notes, [...ends], run.running]).toEqual([[], [], ['main']]);
  });

  it('runs a context two starts reach once, in the one world they share', async () => {
    const { run, notes, ends } = paced();
    run.start('one', { function: '/pkg/main.first()' });
    run.start('two', { function: '/pkg/main.second()' });
    await run.drive(byClockAndHost());
    expect(notes).toEqual(['worked']);
    expect([...ends]).toEqual([
      ['one', 'finished'],
      ['two', 'finished'],
    ]);
  });

  it('ends the start whose live code panics, and goes on with the others', async () => {
    const { run, ends } = paced();
    run.start('bad', { function: '/pkg/main.failing()' });
    run.start('good', { function: '/pkg/main.first()' });
    await run.drive(byClockAndHost());
    expect(new Map(ends)).toEqual(
      new Map([
        ['bad', 'failed'],
        ['good', 'finished'],
      ]),
    );
  });
});
