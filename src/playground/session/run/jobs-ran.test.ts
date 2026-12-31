/**
 * A context's delegated job as its session tells it (docs/arch/playground.md, Who ran it): a
 * stream of its own, with its own moments, waits and logs, the start that serves it standing
 * where it awaited the context. Beside calls-ran.test.ts, which has what a run's end leaves of a
 * job and a job run again.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { ownerOf } from '../../history/stretches.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { ranOf, streamOf } from '../../protocol/ran-by.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach, int } from '../record/statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** The stream of the first attempt of the first job the context "k" delegates. */
const job = streamOf({ job: { context: 'k', number: 0, attempt: 0 } });

const kinds = (moments: readonly EventOf<'moment'>[], stream: string) =>
  moments.filter((moment) => moment.stream === stream).map(({ what }) => what.kind);

/** `main` awaiting a context whose job asks a person. */
const delegating = program(
  runtimeImport,
  'extern live async fn ask(question: String) -> Int',
  'ista async fn order() -> Int:',
  '  await runtime.delegate ask("How many?")',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

describe("the lines of a context's job, while a start awaits the context", () => {
  it("are the job's own, in a stream of its own: the start's does not move until its answer", async () => {
    const { done, startMain, leftToPerson, until, ended } = testing(buildOf(delegating));
    await startMain();
    await leftToPerson(1);
    const asked = await until('the job to await its call', ({ moments }) =>
      moments.some(({ stream, what }) => stream === job && what.kind === 'awaited'),
    );
    // The context awaits the job, said by its number: a future of it is read by how the job stands.
    expect(asked.contexts.get('k')?.waits).toMatchObject([
      { kind: 'job', job: { context: 'k', number: 0 } },
    ]);
    const ofMain = asked.moments.filter(({ stream }) => stream === 'start:main');
    expect(ofMain.map(({ what }) => what.kind)).toEqual(['began', 'awaited']);
    // No step of the job is the start's: nothing of its block is in the start's record.
    const { steps } = await done({ kind: 'steps', stream: 'start:main', from: 0, to: 9999 });
    const called = steps.flatMap((step) => (step.kind === 'call' ? [step.function] : []));
    expect(called.filter((name) => name.startsWith('/pkg/main.order'))).toEqual([]);
    expect(kinds(asked.moments, job)).toEqual(['began', 'awaited']);
    const awaited = asked.moments.findLast(({ stream }) => stream === job);
    expect(awaited?.stood.waits).toMatchObject([{ kind: 'call', call: 1 }]);
    expect(asked.jobs.get(job)).toMatchObject({ context: 'k', by: 'main', state: 'waiting' });
    // Every step it ran is its own stop's.
    const last = asked.records.get(job)?.last ?? -1;
    expect(last).toBeGreaterThanOrEqual(0);
    expect(ownerOf(asked.moments, job, last)?.moment).toBe(awaited?.moment);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '3' } });
    const over = await ended();
    expect(kinds(over.moments, job).slice(-2)).toEqual(['answered', 'returned']);
    expect(over.jobs.get(job)).toMatchObject({ state: 'returned', waits: [] });
    expect(over.starts.get('main')).toMatchObject({ state: 'returned', returned: int(3) });
    const all: readonly string[] = over.moments.map(({ what }) => what.kind);
    expect(all).not.toContain('ran');
  });
});

describe("what a context's job logs", () => {
  /** A context whose job is live code of the program's own, which logs. */
  const noting = program(
    runtimeImport,
    "from '/std/log' import * as log",
    'live async fn note() -> Int:',
    '  log.info("noted")',
    '  1',
    'ista async fn order() -> Int:',
    '  log.info("ordering")',
    '  await runtime.delegate note()',
    'live async fn main() -> Int:',
    '  log.info("starting")',
    '  await runtime.once("k") order()',
  );

  it('says its job, so its context: never the start serving it', async () => {
    const { startMain, ended } = testing(buildOf(noting));
    await startMain();
    const { logs } = await ended();
    expect(logs.map(({ text, by }) => [text, by])).toEqual([
      ['starting', { start: 'main' }],
      ['ordering', { context: 'k' }],
      ['noted', { job: { context: 'k', number: 0, attempt: 0 } }],
    ]);
  });
});

describe('the timers of two jobs one start serves, due at one instant', () => {
  /** A job that sleeps an hour, beside one racing a person's answer against an hour. */
  const racing = program(
    runtimeImport,
    "from '/std/time' import * as time",
    'extern live async fn ask(question: String) -> Int',
    'live async fn slept() -> Int:',
    '  await time.delay(1h)',
    '  1',
    'live async fn raced() -> Int:',
    '  const reply = ask("b")',
    '  await select:',
    '    case reply as n: n',
    '    case time.delay(1h): 0',
    'ista async fn sleeping() -> Int:',
    '  await runtime.delegate slept()',
    'ista async fn waiting() -> Int:',
    '  await runtime.delegate raced()',
    'live async fn main() -> Int:',
    '  const a = runtime.once("a") sleeping()',
    '  const b = runtime.once("b") waiting()',
    '  await a + await b',
  );

  it('fire as one: the job not named is answered by its timer alone, never by its open call', async () => {
    const { done, startMain, leftToPerson, ended } = testing(buildOf(racing));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'clock', move: { by: 3_600_000 } });
    const over = await ended();
    const answers = over.moments.flatMap(({ stream, what }) =>
      stream.startsWith('job:') && what.kind === 'answered' ? [what.on.kind] : [],
    );
    expect(answers).toEqual(['timer', 'timer']);
  });
});

describe('a job let go as the start serving it returns, the run going on', () => {
  /** `main` returning at a person's answer, the job of a context it never awaits asleep. */
  const leaving = program(
    runtimeImport,
    "from '/std/time' import * as time",
    'extern live async fn ask(question: String) -> Int',
    'live async fn slept() -> Int:',
    '  await time.delay(1h)',
    '  1',
    'ista async fn sleeping() -> Int:',
    '  await runtime.delegate slept()',
    'live async fn main() -> Int:',
    '  const left = runtime.once("k") sleeping()',
    '  await ask("Go on?")',
  );

  it('leaves no timer of its own to fire: the attempt after it wakes by its own, and the run ends', async () => {
    const { done, startMain, leftToPerson, ended } = testing(buildOf(leaving));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '1' } });
    const { jobs, contexts } = await ended();
    expect([...jobs.values()].map(({ state }) => state)).toEqual(['unsettled', 'returned']);
    expect(contexts.get('k')).toMatchObject({ state: 'returned', returned: int(1) });
  });
});

describe('a job whose own code panics', () => {
  /** A job that panics on the line after its wait. */
  const panicking = program(
    runtimeImport,
    "from '/std/time' import * as time",
    'live async fn bad() -> Int:',
    '  await time.delay(1h)',
    '  panic("boom")',
    'ista async fn order() -> Int:',
    '  await runtime.delegate bad()',
    'live async fn main() -> Int:',
    '  await runtime.once("k") order()',
  );
  const lines = { panics: 5 };

  it('is answered by the timer that woke it, then failed on the line that panicked', async () => {
    const { startMain, ended } = testing(buildOf(panicking));
    await startMain();
    const { moments, jobs, run } = await ended();
    // Said of the job, whose panic it is, though the start serving it failed with it.
    expect(run?.end).toEqual({ how: 'panicked', by: ranOf(job), message: 'boom' });
    expect(kinds(moments, job)).toEqual(['began', 'awaited', 'answered', 'failed']);
    const failed = moments.findLast(({ stream }) => stream === job);
    expect(failed?.site).toMatchObject({ line: lines.panics });
    // Its timer went off: it waits on nothing any more.
    expect(jobs.get(job)).toMatchObject({ state: 'failed', error: { message: 'boom' }, waits: [] });
  });

  it('fails alike in a context started by hand, which no start of the session serves', async () => {
    const { done, ended } = testing(buildOf(panicking));
    await done({ kind: 'start', function: '/pkg/main.order()', arguments: '[]' });
    const { moments, jobs, run } = await ended();
    const [[stream, ofHand] = []] = [...jobs];
    expect(kinds(moments, stream ?? '')).toEqual(['began', 'awaited', 'answered', 'failed']);
    expect(ofHand).toMatchObject({ state: 'failed', waits: [] });
    // The run serving it is gone with it: the program's panic, said of the job, no failure of the runner's.
    expect(run?.end).toEqual({ how: 'panicked', by: ranOf(stream ?? ''), message: 'boom' });
  });
  /** Live code whose callee panics before any wait, as a start and as a context's job. */
  const atOnce = program(
    runtimeImport,
    'live async fn now() -> Int:',
    '  panic("now")',
    'live async fn outer() -> Int:',
    '  await now()',
    'ista async fn order() -> Int:',
    '  await runtime.delegate now()',
    'live async fn main() -> Int:',
    '  await runtime.once("k") order()',
  );
  const calls = { outer: 5, block: 7 };

  it('fails as a start does where what it called panicked: on its own line that made the call', async () => {
    const asStart = testing(buildOf(atOnce));
    await asStart.done({ kind: 'start', function: '/pkg/main.outer()', arguments: '[]' });
    const ofStart = (await asStart.ended()).moments.findLast(({ what }) => what.kind === 'failed');
    expect(ofStart?.site).toMatchObject({ function: '/pkg/main.outer', line: calls.outer });
    const asJob = testing(buildOf(atOnce));
    await asJob.startMain();
    const { moments, jobs, run } = await asJob.ended();
    expect(run?.end).toMatchObject({ how: 'panicked', message: 'now' });
    // The job's own code is the block its `delegate` runs, which called what panicked.
    const ofJob = moments.findLast(({ stream }) => stream === job);
    expect(ofJob).toMatchObject({
      what: { kind: 'failed' },
      site: { function: '/pkg/main.order.lambda', line: calls.block },
    });
    expect(jobs.get(job)?.error?.trace[0]).toMatchObject({ site: { function: '/pkg/main.now' } });
  });
});

describe('a job that runs no line of its own', () => {
  /** A job that is a call left to the person: what it was delegated gave a future back, and returned. */
  const asking = program(
    runtimeImport,
    'extern live async fn ask() -> Int',
    'ista async fn order() -> Int:',
    '  const one = 1',
    '  one + await runtime.delegate ask()',
    'live async fn main() -> Int:',
    '  await runtime.once("k") order()',
  );
  /** Its `delegate`'s line, which a moment of its block's own stands on too. */
  const delegate = { module: '/pkg/main', line: 5 };

  it('stands on the line of its `delegate` at every moment: it has no first line to be before', async () => {
    const { startMain, leftToPerson, done, ended } = testing(buildOf(asking));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '4' } });
    const { moments } = await ended();
    const own = moments.filter(({ stream }) => stream === job);
    expect(own.map(({ what }) => what.kind)).toEqual(['began', 'awaited', 'answered', 'returned']);
    expect(own.map(({ site }) => site)).toEqual(own.map(() => expect.objectContaining(delegate)));
  });
});

describe('the function a job runs', () => {
  /** A context delegating a function of the program's, then an extern, each the one call of its block. */
  const delegatingBoth = program(
    runtimeImport,
    'extern live async fn ask() -> Int',
    'live async fn noted(n: Int) -> Int:',
    '  n + 1',
    'ista async fn order() -> Int:',
    '  const one = await runtime.delegate noted(1)',
    '  one + await runtime.delegate ask()',
    'live async fn main() -> Int:',
    '  await runtime.once("k") order()',
  );

  it('is told with the job: the one its `delegate` calls, never the block that calls it', async () => {
    const { startMain, leftToPerson, done, ended } = testing(buildOf(delegatingBoth));
    await startMain();
    await leftToPerson(1);
    await done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '4' } });
    const { jobs } = await ended();
    const ran = [...jobs.values()].map(({ number, function: called }) => [number, called]);
    expect(ran).toEqual([
      [0, '/pkg/main.noted'],
      [1, '/pkg/main.ask'],
    ]);
  });
});
