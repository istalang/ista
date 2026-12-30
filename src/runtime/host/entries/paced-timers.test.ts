/**
 * The timers of a paced run as its host reads and fires them (paced-run.ts `timers`, `fire`): one
 * run's of one instant at a time, a context's as a live run's, so no timer fires because another
 * run's did or because a later one of its own was let through.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { encodedLines } from '../../../compiler/compile.test-kit.ts';
import type { HostExterns } from '../boundary/host-natives.ts';
import type { Admit } from '../driving/world-driving.ts';
import type { WaitingTimer } from '../driving/world-timers.ts';
import { pacedTest } from './paced-run.test-kit.ts';

const program = encodedLines(
  runtimeImport,
  "from '/std/time' import * as time",
  'extern fn note(text: String) -> Int',
  'ista async fn slow(text: String) -> String:',
  '  await time.delay(2s)',
  '  _ = note(text)',
  '  text',
  'live async fn one() -> String: await runtime.once("a") slow("a")',
  'live async fn two() -> String: await runtime.once("b") slow("b")',
  'live async fn noting(text: String, after: time.Duration):',
  '  await time.delay(after)',
  '  _ = note(text)',
  'live async fn main():',
  '  const short = noting("short", 1s)',
  '  const same = noting("same", 1s)',
  '  const long = noting("long", 5s)',
  '  await short',
  '  await same',
  '  await long',
);

/** A paced run of the program, with the notes its code made. */
function paced() {
  const notes: string[] = [];
  const externs: HostExterns = {
    '/pkg/main.note(String)': (text: string) => {
      notes.push(text);
      return 0n;
    },
  };
  return { ...pacedTest(program, { externs }), notes };
}

/**
 * An admission firing, one at a time, the timer each of `picks` chooses among those waiting, and
 * stopping after the last; with the timers each saw waiting and the notes made once each ran.
 */
function firing(
  run: ReturnType<typeof paced>['run'],
  notes: readonly string[],
  picks: readonly ((waiting: readonly WaitingTimer[]) => WaitingTimer | undefined)[],
) {
  const waiting: (readonly WaitingTimer[])[] = [];
  const noted: (readonly string[])[] = [];
  let fired = 0;
  const admit: Admit = () => {
    if (fired > 0) {
      noted.push([...notes]);
    }
    const pick = picks[fired];
    fired += 1;
    if (pick === undefined) {
      return Promise.resolve('idle');
    }
    waiting.push(run.timers());
    const timer = pick(run.timers());
    if (timer !== undefined) {
      run.fire(timer);
    }
    return Promise.resolve(undefined);
  };
  return { admit, waiting, noted };
}

const first = (waiting: readonly WaitingTimer[]) => waiting[0];
const of = (name: string) => (waiting: readonly WaitingTimer[]) =>
  waiting.find((timer) => timer.of.name === name);

describe("a paced run's timers", () => {
  it("fire for one context alone, another's of the same instant left waiting", async () => {
    const { run, notes, ends } = paced();
    run.start('one', { function: '/pkg/main.one()' });
    run.start('two', { function: '/pkg/main.two()' });
    const { admit, waiting, noted } = firing(run, notes, [of('b'), of('a')]);
    expect(await run.drive(admit)).toBe('idle');
    expect(waiting).toEqual([
      [
        { of: { kind: 'instance', name: 'a' }, at: 2000n },
        { of: { kind: 'instance', name: 'b' }, at: 2000n },
      ],
      [{ of: { kind: 'instance', name: 'a' }, at: 2000n }],
    ]);
    expect(noted).toEqual([['b'], ['b', 'a']]);
    expect([...ends]).toEqual([
      ['two', 'finished'],
      ['one', 'finished'],
    ]);
  });

  it("fire together for one run's of one instant, a later one of its own left waiting", async () => {
    const { run, notes, ends } = paced();
    run.start('main');
    const { admit, waiting, noted } = firing(run, notes, [first, first]);
    await run.drive(admit);
    expect(waiting).toEqual([
      [{ of: { kind: 'live', name: 'main' }, at: 1000n }],
      [{ of: { kind: 'live', name: 'main' }, at: 5000n }],
    ]);
    expect(noted).toEqual([
      ['short', 'same'],
      ['short', 'same', 'long'],
    ]);
    expect(ends.get('main')).toBe('finished');
  });

  it('fire nothing that is due after the instant fired', async () => {
    const { run, notes } = paced();
    run.start('main');
    const early = (): WaitingTimer => ({ of: { kind: 'live', name: 'main' }, at: 999n });
    const { admit, noted } = firing(run, notes, [early]);
    await run.drive(admit);
    expect(noted).toEqual([[]]);
    expect(run.timers()).toEqual([{ of: { kind: 'live', name: 'main' }, at: 1000n }]);
  });
});
