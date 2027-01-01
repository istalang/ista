/**
 * What a host that watches hears of a delegated job (observer/runs.ts `JobRan`): its live code
 * told apart from the run serving it, in its life, its waits, its logs and its record.
 */

import { describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { lines } from '../../compiler/parser/parse.test-kit.ts';
import { builtAs, recordingBuild } from '../../compiler/recording.test-kit.ts';
import { hearing } from '../observer/observer.test-kit.ts';
import type { JobLife } from '../observer/observer.ts';
import type { RecordEvent } from '../observer/record.ts';
import { type JobRan, type Ran, ranKey } from '../observer/runs.ts';
import type { Wait } from '../observer/waits.ts';
import { keptStreams } from '../run/compiled/recording/recording.test-kit.ts';
import { byClockAndHost } from './driving/world-driving.ts';
import { pacedTest } from './entries/paced-run.test-kit.ts';

const source = lines(
  runtimeImport,
  "from '/std/log' import * as log",
  'extern live async fn ask(who: String) -> String',
  'live async fn asking(who: String) -> String:',
  '  log.info("asking")',
  '  const got = await ask(who)',
  '  got',
  'ista async fn order(who: String) -> String:',
  '  await runtime.delegate asking(who)',
  'live async fn main() -> String:',
  '  await runtime.once("k") order("x")',
  'live async fn both() -> String:',
  '  const first = runtime.once("a") order("a")',
  '  const second = runtime.once("b") order("b")',
  '  const got = await first',
  '  _ = await second',
  '  got',
  'ista async fn leaf(who: String) -> String:',
  '  who',
  'live async fn making(who: String) -> String:',
  '  const got = await ask(who)',
  '  await runtime.once(who) leaf(got)',
  'ista async fn pair() -> String:',
  '  const one = runtime.delegate making("xa")',
  '  const two = runtime.delegate making("xb")',
  '  const got = await one',
  '  _ = await two',
  '  got',
  'live async fn makes() -> String:',
  '  await runtime.once("k") pair()',
  'live async fn keeping(who: String) -> String:',
  '  const kept = runtime.once(who) leaf(who)',
  '  _ = await ask(who)',
  '  await kept',
  'ista async fn keeps() -> String:',
  '  await runtime.delegate keeping("kept")',
  'live async fn holds() -> String:',
  '  await runtime.once("k") keeps()',
);

const main = { kind: 'live', name: 'main' } as const;
/** A function of the job's code, or of the std's loop serving it. */
const ofJobOrLoop = /asking|order\.lambda|\._(?:serve|runJob|worked)/u;
const job = (instance: string, attempt = 0): JobRan => ({ kind: 'job', instance, job: 0, attempt });

/** What a host hears of the start `start`, run to its end, its `ask` answered as it is asked. */
async function heardOf(
  start: string,
  definition = builtAs(source, {}),
  listensTo: (ran: Ran) => boolean = () => true,
) {
  const served: (readonly [JobRan, JobLife])[] = [];
  const waits: (readonly [Ran, readonly Wait[]])[] = [];
  /** What made each instance, as its first commit said. */
  const parents = new Map<string, Ran | undefined>();
  const { streams, observer: kept } = keptStreams();
  const observer = {
    ...kept,
    recording: (ran: Ran) => (listensTo(ran) ? kept.recording(ran) : undefined),
  };
  const { run, logged: logs } = pacedTest(
    { definition },
    {
      externs: { '/pkg/main.ask(String)': (who: string) => Promise.resolve(`for ${who}`) },
      observer: hearing({
        ...observer,
        served: (ran, life) => served.push([ran, life]),
        waiting: (of, where) => waits.push([of, where]),
        committed: ({ instance, parent }) => {
          if (!parents.has(instance)) {
            parents.set(instance, parent);
          }
        },
      }),
    },
  );
  run.start('main', { function: start });
  await run.drive(byClockAndHost());
  return { served, waits, logs, streams, parents };
}

const kinds = (where: readonly Wait[]) => where.map(({ kind }) => kind);
const calls = (events: readonly RecordEvent[] | undefined) =>
  (events ?? []).flatMap((event) => (event.kind === 'call' ? [event] : []));

describe('what a host hears of a delegated job', () => {
  it('is its life in the run serving it: begun there, and over once it replied', async () => {
    const { served } = await heardOf('/pkg/main.main()');
    expect(served).toEqual([
      [job('k'), { kind: 'began', by: main }],
      [job('k'), { kind: 'ended', how: 'returned' }],
    ]);
  });

  it("tells where its live code waits as the job's, never the run's own", async () => {
    const { waits } = await heardOf('/pkg/main.main()');
    const of = (ran: Ran) =>
      waits.filter(([by]) => ranKey(by) === ranKey(ran)).map(([, where]) => kinds(where));
    // Its end takes its waits: none is told gone.
    expect(of(job('k'))).toEqual([['call']]);
    // The run serving it awaits its context and nothing else.
    expect(of(main).flat()).not.toContain('call');
    expect(of(main)).toContainEqual(['instance']);
  });

  it('names the job itself as what made a context its live code called into, two of one context alive at once each its own', async () => {
    const { parents, served } = await heardOf('/pkg/main.makes()');
    const [first, second] = served.flatMap(([ran, { kind }]) => (kind === 'began' ? [ran] : []));
    expect([first?.job, second?.job]).toEqual([0, 1]);
    // Both had begun before either made its context.
    expect(parents.get('xa')).toEqual(first);
    expect(parents.get('xb')).toEqual(second);
    expect(parents.get('k')).toEqual(main);
  });

  it('names the job as what made a context its code started and only kept, awaiting something else first', async () => {
    const { parents, served } = await heardOf('/pkg/main.holds()');
    const [began] = served.flatMap(([ran, { kind }]) => (kind === 'began' ? [ran] : []));
    expect(began).toEqual(job('k'));
    // Nothing awaits the call that makes it while it is made: who started that call says it.
    expect(parents.get('kept')).toEqual(began);
  });

  it('says of a log its live code wrote that the job did', async () => {
    const { logs } = await heardOf('/pkg/main.main()');
    expect(logs.map(({ by, job: wrote, message }) => [by, wrote, message])).toEqual([
      [main, job('k'), 'asking'],
    ]);
  });

  it('tells its code a stream of its own, whose stack ends at what it was delegated', async () => {
    const definition = recordingBuild(source);
    const { streams, logs } = await heardOf('/pkg/main.main()', definition);
    const named = (events: readonly RecordEvent[] | undefined) =>
      calls(events).map(({ function: called }) => definition.functions[called]?.name);
    const ofJob = streams.get('k job 0 0');
    expect(named(ofJob)).toContain('/pkg/main.asking');
    expect(named(streams.get('main live'))).not.toContain('/pkg/main.asking');
    // No frame of the loop serving it stands under it.
    const outermost = calls(ofJob).filter(({ parent }) => parent === undefined);
    expect(named(outermost)).toEqual(['/pkg/main.order.lambda']);
    // Its log stands in its own stream, at a count of that stream's events.
    const statements = (ofJob ?? []).length;
    expect(logs[0]?.recorded).toBeGreaterThan(0);
    expect(logs[0]?.recorded).toBeLessThanOrEqual(statements);
  });

  it('tells the code of a job nobody listens to in no stream, the run serving it least of all', async () => {
    const definition = recordingBuild(source);
    const heard = await heardOf('/pkg/main.main()', definition, ({ kind }) => kind !== 'job');
    expect([...heard.streams.keys()].filter((name) => name.includes('job'))).toEqual([]);
    const ofMain = calls(heard.streams.get('main live')).map(
      ({ function: called }) => definition.functions[called]?.name ?? '',
    );
    expect(ofMain).toContain('/pkg/main.main');
    expect(ofMain.filter((name) => ofJobOrLoop.test(name))).toEqual([]);
  });

  it('keeps the jobs of two contexts one run serves apart', async () => {
    const { served, waits } = await heardOf('/pkg/main.both()');
    const began = served.flatMap(([ran, life]) => (life.kind === 'began' ? [ran.instance] : []));
    expect(began.toSorted()).toEqual(['a', 'b']);
    const waited = waits.flatMap(([by, where]) =>
      by.kind === 'job' && where.length > 0 ? [by.instance] : [],
    );
    expect(waited.toSorted()).toEqual(['a', 'b']);
  });
});
