/**
 * What a recording build costs a host that watches nothing: its code asks for a recorder that is not
 * there, nothing is collected for a commit, and it ends as any build does; and what a stream holds
 * where nothing was told of it.
 */

import { expect, it } from 'vitest';
import { lines } from '../../../../compiler/parser/parse.test-kit.ts';
import { recordingBuild } from '../../../../compiler/recording.test-kit.ts';
import { keyedTablesOf } from '../../../../definition/run/program-identity.ts';
import { stdNatives } from '../../../../stdlib/natives.ts';
import { ManualClock } from '../../../clock.ts';
import { DurableWorld } from '../../../host/durable-world.ts';
import { pacedTest } from '../../../host/entries/paced-run.test-kit.ts';
import { Recordings } from '../../../host/entries/recordings.ts';
import { onlyProgram } from '../../../host/programs/known-programs.ts';
import { hearing } from '../../../observer/observer.test-kit.ts';
import type { RunObserver } from '../../../observer/observer.ts';
import type { Shown } from '../../../observer/record.ts';
import { testSeed } from '../../../runtime.test-kit.ts';
import { memoryStore } from '../../../store.ts';
import { compiledInProcess } from '../in-process.ts';
import { Recording } from './recording.ts';

const definition = recordingBuild(
  lines(
    'fn counted(count: Int) -> Array<Int>: [for n in 0..count: n]',
    'live async fn main() -> Array<Int>:',
    '  let all = counted(100)',
    '  all',
  ),
);

/** A live run of the program in a world whose host is watched by `observer`, or by nobody. */
function runWatched(observer?: RunObserver) {
  const program = { ...keyedTablesOf({ definition }), code: compiledInProcess(definition) };
  const world = new DurableWorld(
    {
      natives: stdNatives,
      clock: new ManualClock(),
      seed: testSeed,
      store: memoryStore(),
      ...(observer === undefined ? {} : { observer }),
    },
    onlyProgram(() => program),
    { recordings: observer && new Recordings((of) => observer.recording(of)) },
  );
  return world.liveRun(program, 'main', () => undefined);
}

it('has no recorder and collects nothing where nobody watches', () => {
  const { recorder, told } = runWatched();
  expect([recorder, told]).toEqual([undefined, undefined]);
});

it('has no recorder where an observer listens to no stream of it', () => {
  const { recorder, told } = runWatched(hearing({}));
  expect(recorder).toBeUndefined();
  expect(told).toBeDefined();
});

it('runs to its end all the same', async () => {
  const { run, ends } = pacedTest({ definition });
  run.start('main');
  await run.drive(() => Promise.resolve('idle'));
  expect([...ends]).toEqual([['main', 'finished']]);
});

it('shows what a start gave at ten times the size of a variable', async () => {
  const told: Shown[] = [];
  const { run, results } = pacedTest(
    { definition },
    {
      observer: hearing({
        recording: () => (event) => {
          if (event.kind === 'set') {
            told.push(event.value);
          }
        },
      }),
    },
  );
  run.start('main');
  await run.drive(() => Promise.resolve('idle'));
  const itemsOf = (value: Shown | undefined) =>
    typeof value === 'object' && value?.kind === 'array' ? value.items.length : undefined;
  expect(itemsOf(told.at(-1))).toBeLessThan(100);
  expect(itemsOf(results.get('main'))).toBe(100);
});

it('forgets a call begun in a run read back before anything of its stream was told', () => {
  const recording = new Recording(() => undefined, true);
  recording.began(7, recording.frame(0, undefined, { makes: false, serving: false }));
  recording.readBack();
  expect(recording.frameOf(7)).toBeUndefined();
  expect(recording.told).toBe(0);
});
