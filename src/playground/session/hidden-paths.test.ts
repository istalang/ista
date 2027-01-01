/**
 * A path hidden is never stood on (docs/arch/playground.md, Stepping), through a session: with
 * the program's own code alone shown, no place of a run stands on a library's line, whatever kind
 * of place it is (a stand, a wait, a return, a failure), and no step comes to one. A stop inside
 * a library stands on the line of the program's that called it (history/steps/stops.ts
 * `linesStoppedOn`); where none did it is no place, which the shop's record shows
 * (examples/orm/page/shop-places.slow.test.ts): a job a library delegates.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { isOfLibrary } from '../../foundation/language/names/code-owner.ts';
import { linesStoppedOn } from '../history/steps/stops.ts';
import { ranOf, trackOf } from '../protocol/ran-by.ts';
import { ownCodeShown } from '../protocol/seen/paths-shown.ts';
import type { Place } from '../protocol/seen/place.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { session } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

/**
 * Every kind of stop inside a library: a context of a library's function (`theirs`, begun on
 * line 14), a wait in one the program awaits (line 7), a job of one that runs the program's
 * function between two waits of its own and returns on its own line (line 8), and a failure in
 * one (line 12).
 */
const insideLibraries = program(
  runtimeImport,
  "from '/lib/kit/slow' import attempt, fails, twice",
  'live async fn mine() -> Int:',
  '  const two = 1 + 1',
  '  two',
  'ista async fn order() -> Int:',
  '  const waited = await twice()',
  '  const got = await runtime.delegate attempt(mine)',
  '  got + waited',
  'ista async fn bad() -> Int:',
  '  const one = 1',
  '  fails(one)',
  'live async fn main() -> Int:',
  '  const theirs = await runtime.once("theirs") twice()',
  '  const ours = await runtime.once("k") order()',
  '  ours + theirs + await runtime.once("f") bad()',
);

type Tested = ReturnType<typeof session>;

async function ran(): Promise<Tested> {
  const tested = session(testing, insideLibraries);
  await tested.startMain();
  await tested.ended();
  return tested;
}

/** The line `place` stands on as a page shows it, by the program's own code alone: `kit` for a library's, `-` for none. */
async function lineShown({ view, done, standAt }: Tested, place: Place): Promise<string> {
  const moment = view.get().moments[place.moment];
  if (moment === undefined) {
    return 'nowhere';
  }
  const stopped = async () => {
    const { steps } = await done({
      kind: 'steps',
      stream: moment.stream,
      from: 0,
      to: moment.step ?? -1,
    });
    return linesStoppedOn(steps, ownCodeShown)(moment);
  };
  const site = place.step === undefined ? await stopped() : await standAt(place);
  const kind = place.step === undefined ? moment.what.kind : 'stand';
  const line = site === undefined ? '-' : `${isOfLibrary(site.module) ? 'kit ' : ''}${site.line}`;
  return `${moment.stream} ${kind} ${line}`;
}

const ways = ['over', 'into', 'out', 'back'] as const;

const isHidden = (line: string) => line.includes('kit') || line.endsWith('-');

describe("a run looked at with the program's own code alone shown", () => {
  it('has no place on a line of a library: a wait and a return inside one stand on the line that called it', async () => {
    const tested = await ran();
    const lines: string[] = [];
    for (const { place } of await tested.everyPlace()) {
      // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
      lines.push(await lineShown(tested, place));
    }
    expect(lines.filter(isHidden)).toEqual([]);
    // A wait inside a library stands on the line that called it: the program's await, and for a
    // library's function run as a context the line that began it.
    expect(lines).toContain('context:k saved 7');
    expect(lines).toContain('context:theirs saved 14');
    // So do a job's waits and its return inside the library's function it is: on the line that delegated it.
    expect(lines).toContain('job:0:0:k awaited 8');
    expect(lines).toContain('job:0:0:k returned 8');
    expect(lines.some((line) => line.includes('failed'))).toBe(true);
  });

  it('comes to no line of a library by any step from any place, of the one that ran it or of its context', async () => {
    const tested = await ran();
    const { moments } = tested.view.get();
    const steps = (await tested.everyPlace()).flatMap(({ place, of }) =>
      [of, trackOf(ranOf(moments[place.moment]?.stream ?? ''))].flatMap((by) =>
        ways.map((way) => ({ way, of: by, from: place, after: place, paths: ownCodeShown })),
      ),
    );
    const hidden: string[] = [];
    for (const step of steps) {
      // biome-ignore lint/performance/noAwaitInLoops: one session steps from each place in turn.
      const answer = await tested.view.send({ kind: 'stepTo', ...step });
      const came = answer.kind === 'done' ? answer.result.place : undefined;
      const line = came === undefined ? 'nowhere' : await lineShown(tested, came);
      if (isHidden(line)) {
        hidden.push(
          `${step.way} of ${JSON.stringify(step.of)} from ${JSON.stringify(step.from)}: ${line}`,
        );
      }
    }
    expect(steps.length).toBeGreaterThan(100);
    expect(hidden).toEqual([]);
  });
});
