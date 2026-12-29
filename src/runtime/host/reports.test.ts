/**
 * What a host hears of a paced run as it happens (binding.ts `HostReports`): each commit of a
 * context with where it waits and what made it, the runtime's bookkeeping told apart; each wait
 * of live code; and a context's panic.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { encodedLines } from '../../compiler/compile.test-kit.ts';
import { keyedTablesOf } from '../../definition/run/program-identity.ts';
import { stdNatives } from '../../stdlib/natives.ts';
import { ManualClock } from '../clock.ts';
import type { Commit, Wait } from '../instance-state.ts';
import { paceLive } from '../program.ts';
import { compiledInProcess } from '../run/compiled/in-process.ts';
import { testSeed } from '../runtime.test-kit.ts';
import { byClockAndHost } from './driving/world-driving.ts';

const program = encodedLines(
  runtimeImport,
  "from '/std/time' import * as time",
  'extern live async fn ask(who: String) -> String',
  'ista async fn order() -> String:',
  '  await time.delay(1s)',
  '  await runtime.delegate ask("x")',
  'ista fn boom() -> Int: panic("no")',
  'live async fn main() -> String:',
  '  const got = await runtime.once("k") order()',
  '  await time.delay(2s)',
  '  got',
  'live async fn failing() -> Int: await runtime.run("bad") boom()',
);

/** What a host hears of the start `start` of the program, run to its end. */
async function heardOf(start: string | undefined) {
  const commits: Commit[] = [];
  const waits: (readonly [string, readonly Wait[]])[] = [];
  const run = paceLive(
    keyedTablesOf(program),
    {
      natives: stdNatives,
      clock: new ManualClock(),
      seed: testSeed,
      externs: { '/pkg/main.ask(String)': (who: string) => Promise.resolve(`for ${who}`) },
      reports: {
        logs: () => undefined,
        panicked: () => undefined,
        committed: (commit) => commits.push(commit),
        waiting: (instance, where) => waits.push([instance, where]),
      },
    },
    { code: compiledInProcess(program.definition) },
    { ended: () => undefined, logged: () => undefined },
  );
  run.start('main', start === undefined ? {} : { function: start });
  await run.drive(byClockAndHost());
  return { commits, waits };
}

/** A wait as its kind and the line of the author's code it stands at. */
const placed = ({ kind, site, waypoint }: Wait) => [kind, site?.location, waypoint];

describe('what a host hears of a run', () => {
  it("is each commit of a context's own code, with where it waits and what made it", async () => {
    const { commits } = await heardOf(undefined);
    const own = commits.filter((commit) => commit.own);
    expect(own.map(({ instance, parent, state }) => [instance, parent, state.kind])).toEqual([
      ['k', 'main', 'waiting'],
      ['k', 'main', 'waiting'],
      // A context goes on standing for the next call into it, waiting on nothing.
      ['k', 'main', 'waiting'],
    ]);
    expect(own.map(({ waits }) => waits.map(placed))).toEqual([
      [['timer', '/pkg/main:5:3', undefined]],
      [['other', '/pkg/main:6:3', 'job']],
      [],
    ]);
    expect(own[0]?.waits[0]).toMatchObject({ kind: 'timer', until: 1000n });
  });

  it("tells the runtime's bookkeeping commits apart, which wait nowhere of the author's", async () => {
    const { commits } = await heardOf(undefined);
    const bookkeeping = commits.filter((commit) => !commit.own);
    expect(bookkeeping.length).toBeGreaterThan(0);
    expect(bookkeeping.every(({ instance }) => instance === 'k')).toBe(true);
  });

  it('is each wait of live code, once, as it comes to it', async () => {
    const { waits } = await heardOf(undefined);
    expect(waits.map(([instance, where]) => [instance, where.map(placed)])).toEqual([
      ['main', [['other', '/pkg/main:9:15', undefined]]],
      ['main', [['instance', '/pkg/main:9:15', undefined]]],
      ['main', [['timer', '/pkg/main:10:3', undefined]]],
      // It returned: nothing of it waits any more.
      ['main', []],
    ]);
  });

  it("is a context's panic, as the commit that failed, though a call heard it", async () => {
    const { commits } = await heardOf('/pkg/main.failing()');
    expect(commits.map(({ instance, own, state, waits }) => [instance, own, state, waits])).toEqual(
      [['bad', true, expect.objectContaining({ kind: 'panicked', message: 'no' }), []]],
    );
  });
});
